import type { Circle } from '../shared/circle';
import type { CommandResult, ConnectionState, RoomEvent, RoomResult, Settings, VoteCategory } from './contract';

/**
 * How the client reaches the match hub: one typed method for each command of IKI-16, and the events that come
 * back (IKI-26-R4). The infrastructure layer implements it, with the hub connection or with the demo stand-in
 * (IKI-34-R21, IKI-51-R5).
 */
export interface MatchGateway {
  createRoom(displayName: string): Promise<RoomResult>;
  joinRoom(roomCode: string, displayName: string): Promise<RoomResult>;
  /** Asks for a fresh snapshot of a room the caller is seated in. It arrives as a RoomSnapshot event. */
  rejoin(roomCode: string): Promise<CommandResult>;
  leaveRoom(): Promise<CommandResult>;
  updateSettings(settings: Settings): Promise<CommandResult>;
  removePlayer(playerId: string): Promise<CommandResult>;
  /** Answers one of the room's introduction questions in the lobby; no text takes the answer back (IKI-57-R5, IKI-57-R7). */
  saveIntroduction?(questionId: string, text: string): Promise<CommandResult>;
  startMatch(): Promise<CommandResult>;
  saveSlot(slotId: string, text: string): Promise<CommandResult>;
  setReady(ready: boolean): Promise<CommandResult>;
  placeCard(cardId: string, circles: readonly Circle[]): Promise<CommandResult>;
  submitBoard(): Promise<CommandResult>;
  castVote(subjectId: string, category: VoteCategory, cardId: string): Promise<CommandResult>;
  nextReveal(): Promise<CommandResult>;
  /** Pauses the reveal of a large group, or lets it carry on (IKI-40-R16). The demo stand-in, which plays the Standard game only, need not offer it. */
  setRevealPaused?(paused: boolean): Promise<CommandResult>;
  removeCard(cardId: string): Promise<CommandResult>;
  playAgain(): Promise<CommandResult>;
  /** Hears every event the server sends this client. Gives back a function that stops listening. */
  onEvent(listener: (event: RoomEvent) => void): () => void;
  /**
   * Hears when the connection to the server drops, is being tried again, or comes back. A gateway whose connection
   * cannot drop, such as the demo stand-in, need not offer it.
   */
  onConnection?(listener: (state: ConnectionState) => void): () => void;
}
