/**
 * Who this browser is to the server: an anonymous player with a signed token (IKI-33). The infrastructure layer
 * implements it (IKI-34-R21).
 */
export interface IdentityProvider {
  /** The token to present. A new identity is asked for when there is none (IKI-33-R1). */
  token(): Promise<string>;
  /** Forgets the stored identity, so that the next call asks for a new one (IKI-33-R5). */
  forget(): void;
  /**
   * Whether the server refuses the stored identity. False when the server cannot be asked: an identity is not
   * thrown away because the server is away, since the player's seat and saved game go with it. A provider that
   * cannot tell leaves this out.
   */
  refused?(): Promise<boolean>;
}
