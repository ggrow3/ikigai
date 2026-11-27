import { ports } from '../ports';

/** Demo mode only: seats a player that plays on its own (IKI-51-R6). */
export function addSimulatedPlayer(): void {
  ports().demo?.addSimulatedPlayer();
}
