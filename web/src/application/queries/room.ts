// What the multiplayer screens read besides the room itself, so that they need nothing from the domain but its
// types (IKI-30-R4).
import { phases, settingsLimits, voteCategories, type RoomSnapshot } from '@/domain/match/contract';
import { displayNameMax, normaliseRoomCode, roomCodeLength } from '@/domain/match/joining';
import { RoomView } from '@/domain/match/roomView';
import type { Circle } from '@/domain/shared/circle';
import { CircleSet } from '@/domain/shared/circleSet';
import { Region } from '@/domain/shared/region';

export { displayNameMax, normaliseRoomCode, phases, roomCodeLength, settingsLimits, voteCategories };

/** The region a card is in, from the circles it was placed in (IKI-8), or null while it is in none. */
export function regionOf(circles: readonly Circle[]): Region | null {
  return circles.length === 0 ? null : Region.from(CircleSet.of(circles));
}

/** A room made from sample data, for the gallery (IKI-51-R10). */
export function sampleRoom(snapshot: RoomSnapshot): RoomView {
  return RoomView.fromSnapshot(snapshot);
}
