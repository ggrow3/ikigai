import type { ErrorCode, Settings } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host changes the settings of the next match (IKI-18-R3). */
export function updateSettings(settings: Settings): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.updateSettings(settings));
}
