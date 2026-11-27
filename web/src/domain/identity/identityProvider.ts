/**
 * Who this browser is to the server: an anonymous player with a signed token (IKI-33). The infrastructure layer
 * implements it (IKI-34-R21).
 */
export interface IdentityProvider {
  /** The token to present. A new identity is asked for when there is none (IKI-33-R1). */
  token(): Promise<string>;
  /** Forgets the stored identity, so that the next call asks for a new one (IKI-33-R5). */
  forget(): void;
}
