import type { Phase } from '@/domain/match/contract';
import { ports } from '../ports';

/** Demo mode only: jumps the match to a phase, with sample data (IKI-51-R7). */
export function jumpToPhase(phase: Phase): void {
  ports().demo?.jumpTo(phase);
}
