// Checks made before a create or join request is sent, so that a player sees a problem sooner (IKI-34-R18). The
// server makes the same checks and its answer is the final one.
import type { ErrorCode } from './contract';

/** The letters and digits a room code is made of. It leaves out 0, O, 1 and I, which are easy to misread (IKI-17-R1). */
export const roomCodeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCodeLength = 5;
export const displayNameMax = 20;

/** A typed room code in the form the server uses, or null if it cannot be a room code (IKI-17-R8). */
export function normaliseRoomCode(typed: string): string | null {
  const code = typed.replace(/\s+/g, '').toUpperCase();
  if (code.length !== roomCodeLength) return null;
  return [...code].every((letter) => roomCodeAlphabet.includes(letter)) ? code : null;
}

/** Why a display name would be refused, or null: 1 to 20 characters after trimming (IKI-17-R4). */
export function checkDisplayName(typed: string): ErrorCode | null {
  const name = typed.trim();
  return name.length >= 1 && name.length <= displayNameMax ? null : 'NameInvalid';
}
