// What the use cases need from the outside world. The infrastructure layer supplies it once, at start-up
// (IKI-30-R11), through interfaces the domain layer defines (IKI-34-R21).
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import type { RandomSource } from '@/domain/shared/randomSource';

export interface Ports {
  soloGames: SoloGameRepository;
  random: RandomSource;
}

let supplied: Ports | null = null;

export function providePorts(ports: Ports): void {
  supplied = ports;
}

export function ports(): Ports {
  if (!supplied) throw new Error('The ports have not been provided. Call providePorts at start-up.');
  return supplied;
}
