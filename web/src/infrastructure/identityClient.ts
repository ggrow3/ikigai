import type { IdentityProvider } from '@/domain/identity/identityProvider';

interface Identity {
  playerId: string;
  token: string;
  expiresAt: string;
}

/** The key the identity is stored under. A seat name gives one browser several identities, for trying a match alone. */
export function identityKey(seat: string | null): string {
  return seat ? `ikigai-identity-v1-${seat}` : 'ikigai-identity-v1';
}

/**
 * Keeps this browser's anonymous identity (IKI-33). The token is stored in the browser and asked for from the
 * server only when there is none (IKI-33-R1, IKI-33-R2). A stored token is checked once when it is first used: the
 * server may replace it when it is near its end, and a token the server no longer accepts is thrown away
 * (IKI-33-R4, IKI-33-R5).
 */
export class IdentityClient implements IdentityProvider {
  private asking: Promise<string> | null = null;
  private checked = false;

  constructor(
    private readonly apiBaseUrl: string,
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    private readonly key: string,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  token(): Promise<string> {
    this.asking ??= this.find().finally(() => (this.asking = null));
    return this.asking;
  }

  forget(): void {
    this.checked = false;
    try {
      this.storage.removeItem(this.key);
    } catch {
      // Nothing was stored that could be read back.
    }
  }

  async refused(): Promise<boolean> {
    const stored = this.stored();
    if (!stored) return false;
    try {
      const response = await this.fetcher(`${this.apiBaseUrl}/api/identity`, { headers: { Authorization: `Bearer ${stored.token}` } });
      return response.status === 401;
    } catch {
      return false; // The server cannot be reached, which says nothing about the identity.
    }
  }

  private async find(): Promise<string> {
    const stored = this.stored();
    if (!stored) return this.create();
    if (this.checked) return stored.token;
    const response = await this.fetcher(`${this.apiBaseUrl}/api/identity`, { headers: { Authorization: `Bearer ${stored.token}` } });
    if (response.status === 401) {
      this.forget();
      return this.create();
    }
    this.checked = true;
    if (!response.ok) return stored.token; // The server is in trouble; the token may still be good.
    const answer = (await response.json()) as { token: string | null; expiresAt: string };
    if (!answer.token) return stored.token;
    this.keep({ ...stored, token: answer.token, expiresAt: answer.expiresAt });
    return answer.token;
  }

  private async create(): Promise<string> {
    const response = await this.fetcher(`${this.apiBaseUrl}/api/identity`, { method: 'POST' });
    if (!response.ok) throw new Error(`The server gave no identity (${response.status}).`);
    const identity = (await response.json()) as Identity;
    this.checked = true;
    this.keep(identity);
    return identity.token;
  }

  private stored(): Identity | null {
    try {
      const identity = JSON.parse(this.storage.getItem(this.key) ?? 'null') as Identity | null;
      return identity && typeof identity.token === 'string' ? identity : null;
    } catch {
      return null;
    }
  }

  private keep(identity: Identity): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(identity));
    } catch {
      // Storage full or switched off: the identity lasts as long as the page.
    }
  }
}
