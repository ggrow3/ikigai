// The one place where the outside world is chosen (IKI-30-R11). Demo mode (IKI-51) will swap the
// implementations here and nowhere else. Until a server exists there is nothing to swap, and the client always
// runs in demo mode.

import type { Ports } from '@/application/ports';
import { LocalSoloGameRepository } from './localSoloGameRepository';

export interface Settings {
  demo: boolean;
  apiBaseUrl: string;
  hubBaseUrl: string;
}

/** Reads the build-time settings (IKI-30-R7). */
export function compose(env: { VITE_DEMO?: string; VITE_API_BASE_URL?: string; VITE_HUB_BASE_URL?: string }): Settings {
  return {
    demo: env.VITE_DEMO !== 'false',
    apiBaseUrl: env.VITE_API_BASE_URL ?? '',
    hubBaseUrl: env.VITE_HUB_BASE_URL ?? '',
  };
}

/** Chooses what stands behind each port. With no server yet, the solo game is kept in the browser. */
export function createPorts(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Ports {
  return { soloGames: new LocalSoloGameRepository(storage), random: { next: () => Math.random() } };
}
