import type { IdentityProvider } from '@/domain/identity/identityProvider';
import type { SoloSnapshot } from '@/domain/reflection/soloGame';
import type { SoloGameBackup } from '@/domain/reflection/soloGameRepository';

/**
 * The save API of the solo game (IKI-11): one game for each anonymous player, reached with the player's token
 * (IKI-33-R2). A token the server no longer accepts is thrown away and a new identity is tried once (IKI-33-R5).
 */
export class SoloGameApi implements SoloGameBackup {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly identity: IdentityProvider,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  async read(): Promise<unknown> {
    const response = await this.call('GET');
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`The saved game could not be read (${response.status}).`);
    return response.json();
  }

  async store(game: SoloSnapshot): Promise<void> {
    const response = await this.call('PUT', JSON.stringify(game));
    if (!response.ok) throw new Error(`The game could not be saved (${response.status}).`);
  }

  async erase(): Promise<void> {
    const response = await this.call('DELETE');
    if (!response.ok) throw new Error(`The saved game could not be erased (${response.status}).`);
  }

  private async call(method: string, body?: string): Promise<Response> {
    const send = async () => this.fetcher(`${this.apiBaseUrl}/api/games/solo`, {
      method,
      headers: { Authorization: `Bearer ${await this.identity.token()}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body }),
    });
    const response = await send();
    if (response.status !== 401) return response;
    this.identity.forget();
    return send();
  }
}
