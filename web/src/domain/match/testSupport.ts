// Builders for tests of the Match context: a small room that can be changed field by field.
import type { Circle } from '../shared/circle';
import { defaultSettings, type CardDto, type PlayerSummary, type RoomSnapshot, type SlotDto } from './contract';

export function player(seat: number, displayName: string, more: Partial<PlayerSummary> = {}): PlayerSummary {
  return { playerId: `p${seat}`, displayName, seat, connected: true, ready: false, spectator: false, score: 0, ...more };
}

export function card(cardId: string, text: string, suggestedCircle: Circle, circles: Circle[] = [], authorId = ''): CardDto {
  return { cardId, text, suggestedCircle, circles, authorId };
}

export function slot(slotId: string, subjectId: string, circle: Circle, text = ''): SlotDto {
  return { slotId, subjectId, circle, text };
}

/** A lobby of Ana (host, the viewer), Ben, Cy and Di at version 1, changed by whatever is given. */
export function snapshot(more: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    roomCode: 'K7QXM', version: 1, phase: 'Lobby', deadline: null, hostId: 'p0', viewerId: 'p0', settings: { ...defaultSettings },
    players: [player(0, 'Ana'), player(1, 'Ben'), player(2, 'Cy'), player(3, 'Di')],
    progress: [], mySlots: [], myHand: [], choiceLimit: 0, boards: [], voting: null, reveal: null, scores: null,
    ...more,
  };
}
