/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base address of the REST API (IKI-30-R7). Not used until the server exists. */
  readonly VITE_API_BASE_URL?: string;
  /** Base address of the SignalR hub (IKI-30-R7). Not used until the server exists. */
  readonly VITE_HUB_BASE_URL?: string;
  /** "false" turns demo mode off. Until a server exists the client always runs in demo mode (IKI-51). */
  readonly VITE_DEMO?: string;
}
