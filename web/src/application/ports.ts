// What the use cases need from the outside world. The infrastructure layer supplies it once, at start-up
// (IKI-30-R11), through interfaces the domain layer defines (IKI-34-R21).
import type { Phase } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import type { PrintOptionsRepository } from '@/domain/print/printOptionsRepository';
import type { PatienceBestRepository } from '@/domain/reflection/patienceBest';
import type { SoloGameRepository, SoloGameSync } from '@/domain/reflection/soloGameRepository';
import type { SweepBestRepository } from '@/domain/reflection/sweepBest';
import type { RandomSource } from '@/domain/shared/randomSource';

/** What demo mode adds: players that play on their own, and a jump to any phase (IKI-51-R6, IKI-51-R7). */
export interface DemoControls {
  addSimulatedPlayer(): void;
  jumpTo(phase: Phase): void;
}

export interface Ports {
  soloGames: SoloGameRepository;
  /** Present when the solo game is also saved to the server (IKI-11). */
  soloSync?: SoloGameSync;
  random: RandomSource;
  /** Where the best result of Patience is kept (IKI-58-R17). Without it the best lasts for the visit only. */
  patienceBest?: PatienceBestRepository;
  /** Where the best result of Sweep is kept (IKI-59-R15). Without it the best lasts for the visit only. */
  sweepBest?: SweepBestRepository;
  /** How the match hub is reached. Not needed by the solo game. */
  match?: MatchGateway;
  /** Present only in demo mode. */
  demo?: DemoControls;
  /** Where the print options are remembered (IKI-39-R8). Without it they last for the visit only. */
  printOptions?: PrintOptionsRepository;
}

let supplied: Ports | null = null;

export function providePorts(ports: Ports): void {
  supplied = ports;
}

export function ports(): Ports {
  if (!supplied) throw new Error('The ports have not been provided. Call providePorts at start-up.');
  return supplied;
}

/** The gateway to the match hub. Fails if none was provided. */
export function matchGateway(): MatchGateway {
  const gateway = ports().match;
  if (!gateway) throw new Error('No match gateway has been provided.');
  return gateway;
}
