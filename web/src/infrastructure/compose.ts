// The one place where the outside world is chosen (IKI-30-R11). Demo mode (IKI-51) will swap the
// implementations here and nowhere else. Until a server exists there is nothing to swap, and the client always
// runs in demo mode.

import type { Ports } from '@/application/ports';
import { DemoMatchServer, type Scheduler } from './demo/demoMatchServer';
import { IdentityClient, identityKey } from './identityClient';
import { LocalPrintOptionsRepository } from './localPrintOptionsRepository';
import { LocalPatienceBestRepository } from './localPatienceBestRepository';
import { LocalSoloGameRepository } from './localSoloGameRepository';
import { LocalSweepBestRepository } from './localSweepBestRepository';
import { SignalRMatchGateway } from './signalRMatchGateway';
import { SoloGameApi } from './soloGameApi';
import { SyncedSoloGameRepository } from './syncedSoloGameRepository';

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
 * Chooses what stands behind each port (IKI-30-R11). In demo mode the solo game is kept in the browser only, and
 * the match hub is the in-memory stand-in, which also supplies the demo controls (IKI-51-R4). Otherwise the solo
 * game is kept in the browser and saved to the server (IKI-11), the match hub is the real one, both reached with
 * this browser's anonymous identity (IKI-33), and there are no demo controls. `seat` names one of
 * several identities in the same browser, for trying a match in several tabs.
 */
export function createPorts(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, settings: Settings = { demo: true, apiBaseUrl: '', hubBaseUrl: '' }, seat: string | null = null): Ports {
  const random = { next: () => Math.random() };
  const kept = new LocalSoloGameRepository(storage);
  // The print options are kept in this browser in both modes: printing needs no server (IKI-35-R4).
  const printOptions = new LocalPrintOptionsRepository(storage);
  // The best result of Patience is kept in this browser in both modes (IKI-58-R17).
  const patienceBest = new LocalPatienceBestRepository(storage);
  const sweepBest = new LocalSweepBestRepository(storage);
  if (settings.demo) {
    const demo = new DemoMatchServer({ random, now: () => new Date(), scheduler: timers });
    return { soloGames: kept, random, match: demo, demo, printOptions, patienceBest, sweepBest };
  }
  const identity = new IdentityClient(settings.apiBaseUrl, storage, identityKey(seat));
  const soloGames = new SyncedSoloGameRepository(kept, new SoloGameApi(settings.apiBaseUrl, identity), storage, timers);
  return { soloGames, soloSync: soloGames, random, match: new SignalRMatchGateway(settings.hubBaseUrl, identity), printOptions, patienceBest, sweepBest };
}
