// The one place where the outside world is chosen (IKI-30-R11). Demo mode (IKI-51) will swap the
// implementations here and nowhere else. Until a server exists there is nothing to swap, and the client always
// runs in demo mode.

import type { Ports } from '@/application/ports';
import { DemoMatchServer, type Scheduler } from './demo/demoMatchServer';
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

const timers: Scheduler = {
  after(ms, run) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

/**
 * Chooses what stands behind each port. The solo game is kept in the browser. With no server yet, the match hub is
 * always the demo stand-in, which also supplies the demo controls (IKI-51-R4).
 */
export function createPorts(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Ports {
  const random = { next: () => Math.random() };
  const demo = new DemoMatchServer({ random, now: () => new Date(), scheduler: timers });
  return { soloGames: new LocalSoloGameRepository(storage), random, match: demo, demo };
}
