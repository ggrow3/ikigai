import type { IdentityProvider } from '@/domain/identity/identityProvider';
import { roomEventTypes, type CommandResult, type ConnectionState, type RoomEvent, type RoomResult, type Settings, type VoteCategory } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import type { Circle } from '@/domain/shared/circle';

/** As much of a SignalR connection as the gateway uses, so that tests can supply one. */
export interface HubLink {
  start(): Promise<void>;
  invoke<T>(method: string, ...args: unknown[]): Promise<T>;
  on(event: string, handler: (payload: Record<string, unknown>) => void): void;
  onreconnecting(handler: () => void): void;
  onreconnected(handler: () => void): void;
  onclose(handler: () => void): void;
}

/** Makes a connection to a hub address that presents the token it is given. */
export type HubLinkFactory = (url: string, token: () => Promise<string>) => Promise<HubLink>;

/**
 * How long to wait before each new try after the connection drops: at once, then a little longer each time, then
 * every 10 seconds for as long as the page is open. It never gives up, so a player gets their seat back however
 * long the server or their network was away (IKI-24-R5).
 */
export function reconnectDelay(triesSoFar: number): number {
  return [0, 2000, 5000][triesSoFar] ?? 10000;
}

/**
 * The real connection: the `@microsoft/signalr` library, loaded only when a multiplayer route first needs it
 * (IKI-26-R9), on whatever transport it negotiates, WebSockets first, with automatic reconnect (IKI-15-R2,
 * IKI-15-R3).
 */
export const signalRLink: HubLinkFactory = async (url, token) => {
  const signalR = await import('@microsoft/signalr');
  return new signalR.HubConnectionBuilder().withUrl(url, { accessTokenFactory: token })
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (attempt) => reconnectDelay(attempt.previousRetryCount) })
    .configureLogging(signalR.LogLevel.Warning).build();
};

/**
 * The match hub, reached over SignalR (IKI-26-R4). It owns the one connection, sends each command of IKI-16 as a
 * typed method, and hands every event to whoever listens. It holds no rule of the game and no match data.
 */
export class SignalRMatchGateway implements MatchGateway {
  private link: Promise<HubLink> | null = null;
  private readonly listeners = new Set<(event: RoomEvent) => void>();
  private readonly watchers = new Set<(state: ConnectionState) => void>();
  /** The room this connection is in, so that it can be asked for again after a drop. */
  private roomCode: string | null = null;
  /** The same player has opened the room in another tab, which has the seat now (IKI-24-R12). */
  private replaced = false;

  constructor(
    private readonly hubBaseUrl: string,
    private readonly identity: IdentityProvider,
    private readonly connect: HubLinkFactory = signalRLink,
  ) {}

  async createRoom(displayName: string): Promise<RoomResult> {
    return this.entered(await this.send<RoomResult>('CreateRoom', displayName));
  }

  async joinRoom(roomCode: string, displayName: string): Promise<RoomResult> {
    return this.entered(await this.send<RoomResult>('JoinRoom', roomCode, displayName));
  }

  async rejoin(roomCode: string): Promise<CommandResult> {
    const result = await this.send<CommandResult>('Rejoin', roomCode);
    if (result.ok) this.roomCode = roomCode;
    return result;
  }

  async leaveRoom(): Promise<CommandResult> {
    const result = await this.send<CommandResult>('LeaveRoom');
    if (result.ok) this.roomCode = null;
    return result;
  }

  updateSettings(settings: Settings): Promise<CommandResult> { return this.send('UpdateSettings', settings); }
  removePlayer(playerId: string): Promise<CommandResult> { return this.send('RemovePlayer', playerId); }
  saveIntroduction(questionId: string, text: string): Promise<CommandResult> { return this.send('SaveIntroduction', questionId, text); }
  startMatch(): Promise<CommandResult> { return this.send('StartMatch'); }
  saveSlot(slotId: string, text: string): Promise<CommandResult> { return this.send('SaveSlot', slotId, text); }
  setReady(ready: boolean): Promise<CommandResult> { return this.send('SetReady', ready); }
  placeCard(cardId: string, circles: readonly Circle[]): Promise<CommandResult> { return this.send('PlaceCard', cardId, [...circles]); }
  submitBoard(): Promise<CommandResult> { return this.send('SubmitBoard'); }
  castVote(subjectId: string, category: VoteCategory, cardId: string): Promise<CommandResult> { return this.send('CastVote', subjectId, category, cardId); }
  nextReveal(): Promise<CommandResult> { return this.send('NextReveal'); }
  setRevealPaused(paused: boolean): Promise<CommandResult> { return this.send('SetRevealPaused', paused); }
  removeCard(cardId: string): Promise<CommandResult> { return this.send('RemoveCard', cardId); }
  playAgain(): Promise<CommandResult> { return this.send('PlayAgain'); }

  onEvent(listener: (event: RoomEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onConnection(listener: (state: ConnectionState) => void): () => void {
    this.watchers.add(listener);
    return () => this.watchers.delete(listener);
  }

  private entered(result: RoomResult): RoomResult {
    if (result.ok) this.roomCode = result.roomCode;
    return result;
  }

  private async send<T>(method: string, ...args: unknown[]): Promise<T> {
    // A tab whose seat has moved sends nothing more until the page is loaded again (IKI-24-R12).
    if (this.replaced) throw new Error('This game is open in another tab.');
    const link = await this.open();
    return link.invoke<T>(method, ...args);
  }

  /** Opens the connection the first time it is needed. If it cannot be opened, the next command tries again. */
  private open(): Promise<HubLink> {
    this.link ??= this.start().catch((problem: unknown) => {
      this.link = null;
      this.tell('disconnected');
      throw problem;
    });
    return this.link;
  }

  private async start(): Promise<HubLink> {
    const link = await this.connect(`${this.hubBaseUrl}/hubs/match`, () => this.identity.token());
    for (const type of roomEventTypes) link.on(type, (payload) => this.hear({ ...payload, type } as RoomEvent));
    link.onreconnecting(() => this.tell(this.replaced ? 'replaced' : 'reconnecting'));
    // After a drop the room may have moved on: ask for it again (IKI-16-R5).
    link.onreconnected(() => {
      if (this.replaced) return;
      this.tell('connected');
      if (this.roomCode) void link.invoke('Rejoin', this.roomCode).catch(() => undefined);
    });
    link.onclose(() => {
      this.link = null;
      if (!this.replaced) this.tell('disconnected');
    });
    try {
      await link.start();
    } catch (problem) {
      // A token the server no longer accepts is thrown away, and a new identity is tried once (IKI-33-R5). A
      // server that cannot be reached is another matter: the identity is kept, and with it the player's seat.
      if (this.identity.refused && !(await this.identity.refused())) throw problem;
      this.identity.forget();
      await link.start();
    }
    this.tell('connected');
    return link;
  }

  private hear(event: RoomEvent): void {
    if (event.type === 'ConnectionReplaced') {
      this.replaced = true;
      this.tell('replaced');
    }
    for (const listener of [...this.listeners]) listener(event);
  }

  private tell(state: ConnectionState): void {
    for (const watcher of [...this.watchers]) watcher(state);
  }
}
