// The checks on a saved solo game (IKI-11-R6). What can be cleaned is cleaned; what is not a saved game at all is
// refused. The server has the same rules in server/src/Ikigai.Application/SoloGames.cs, and both are held to the
// cases in shared/rule-cases.json.
import { circles, isCircle } from '../shared/circle';
import type { SoloSnapshot } from './soloGame';

export const maxDeckItems = 200;
export const maxCards = 500;
const maxHistory = 500;
const maxFriendItems = 20;
const maxDeckText = 200;
const maxCardText = 80;
/** The most cards aboard a voyage: 12 at cast off, and the one that came back (IKI-62). */
const maxAboard = 13;
const lastIsland = 3;
/** The largest file that is read as a saved game (IKI-11-R8). */
export const maxSavedGameSize = 2_000_000;

const sources = ['deck', 'prompt', 'own', 'friend'] as const;
const phases = ['play', 'handover', 'friend', 'handback', 'review'] as const;
const stages = ['dock', 'island', 'return', 'arrived'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown): number | null => (typeof value === 'number' && Number.isSafeInteger(value) ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** Card text cleaned, then cut to 80 characters. */
function cut(text: unknown): string {
  const cleaned = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  return cleaned.length > maxCardText ? cleaned.slice(0, maxCardText).trimEnd() : cleaned;
}

/** The cleaned game, or null when it is not a saved game at all. */
export function cleanSavedGame(raw: unknown): SoloSnapshot | null {
  if (!isRecord(raw) || raw.v !== 1) return null;
  if (raw.mode !== 'quick' && raw.mode !== 'full' && raw.mode !== 'voyage') return null;
  // A game of the mode voyage with no voyage is not a saved game (IKI-62-R32).
  if (raw.mode === 'voyage' && !isRecord(raw.voyage)) return null;
  if (!Array.isArray(raw.deck) || raw.deck.length > maxDeckItems) return null;
  if (!Array.isArray(raw.cards) || raw.cards.length > maxCards) return null;

  const deck: SoloSnapshot['deck'] = [];
  for (const item of raw.deck as unknown[]) {
    if (!isRecord(item) || typeof item.text !== 'string' || item.text.length === 0 || item.text.length > maxDeckText) return null;
    if (item.kind === 'deck') deck.push(item.duel === true ? { kind: 'deck', text: item.text, duel: true } : { kind: 'deck', text: item.text });
    else if (item.kind === 'prompt' && isCircle(item.circle)) deck.push({ kind: 'prompt', circle: item.circle, text: item.text });
    else return null;
  }

  // Cards: text cleaned and cut, unknown circles removed, cards with no text or no circle dropped, unknown sources
  // set to "own". A card whose id cannot be right is given the next free one.
  const kept: { id: number | null; text: string; source: SoloSnapshot['cards'][number]['source']; circles: SoloSnapshot['cards'][number]['circles'] }[] = [];
  for (const card of raw.cards as unknown[]) {
    if (!isRecord(card)) continue;
    const text = cut(card.text);
    const given = list(card.circles);
    const chosen = circles.filter((circle) => given.includes(circle));
    if (text.length === 0 || chosen.length === 0) continue;
    const id = whole(card.id);
    const source = sources.find((known) => known === card.source) ?? 'own';
    kept.push({ id: id !== null && id >= 1 && kept.every((other) => other.id !== id) ? id : null, text, source, circles: chosen });
  }
  let highest = Math.max(0, ...kept.map((card) => card.id ?? 0));
  const cards = kept.map((card) => ({ id: card.id ?? ++highest, text: card.text, source: card.source, circles: card.circles }));
  const ids = cards.map((card) => card.id);

  // The marks of IKI-54 are kept where they can be right and left out otherwise: a duel choice is 0 or 1, and a
  // second-look card is a deck card of this deck.
  const pick = (value: unknown) => (value === 0 || value === 1 ? { pick: value } as const : {});
  const look = (value: unknown) => {
    const place = whole(value);
    return place !== null && deck[place]?.kind === 'deck' ? { look: place } : {};
  };

  const history: SoloSnapshot['history'] = [];
  for (const entry of list(raw.history).slice(-maxHistory)) {
    if (!isRecord(entry) || typeof entry.adv !== 'boolean') continue;
    const marks = { ...(entry.duel === true ? { duel: true as const } : {}), ...pick(entry.pick), ...look(entry.look) };
    if (entry.id === null || entry.id === undefined) history.push({ id: null, adv: entry.adv, ...marks });
    else if (whole(entry.id) !== null && ids.includes(entry.id as number)) history.push({ id: entry.id as number, adv: entry.adv, ...marks });
  }

  const friendItems = (value: unknown) => list(value).slice(0, maxFriendItems).flatMap((item) => {
    if (!isRecord(item) || !isCircle(item.circle)) return [];
    const text = cut(item.text);
    return text.length === 0 ? [] : [{ circle: item.circle, text, prompt: typeof item.prompt === 'string' ? item.prompt.slice(0, maxDeckText) : '' }];
  });

  return {
    v: 1,
    phase: phases.find((known) => known === raw.phase) ?? 'play',
    mode: raw.mode,
    deck,
    pos: Math.min(Math.max(whole(raw.pos) ?? 0, 0), deck.length),
    cards,
    history,
    friendQueue: friendItems(raw.friendQueue).map(({ circle, text }) => ({ circle, text })),
    pending: friendItems(raw.pending),
    nextId: Math.max(whole(raw.nextId) ?? 0, highest + 1),
    ...pick(raw.pick),
    ...look(raw.look),
    ...(raw.lookDone === true ? { lookDone: true as const } : {}),
    ...(raw.mode === 'voyage' ? { voyage: cleanVoyage(raw.voyage as Record<string, unknown>) } : {}),
  };
}

/**
 * The voyage of a saved game, cleaned (IKI-62-R31): each card aboard has its text cleaned and cut and only known
 * circles, at most 13 cards are aboard, an unknown stage is the dock, and the island and the place are within their
 * limits. What is true of a voyage beyond that is put right when the game is read back.
 */
function cleanVoyage(raw: Record<string, unknown>): NonNullable<SoloSnapshot['voyage']> {
  const aboard: NonNullable<SoloSnapshot['voyage']>['aboard'] = [];
  for (const item of list(raw.aboard)) {
    if (aboard.length === maxAboard) break;
    if (!isRecord(item)) continue;
    const text = cut(item.text);
    if (text.length === 0) continue;
    const given = list(item.circles);
    aboard.push({ text, ...(item.own === true ? { own: true as const } : {}), circles: circles.filter((circle) => given.includes(circle)) });
  }
  const back = cut(raw.back);
  return {
    stage: stages.find((known) => known === raw.stage) ?? 'dock',
    island: Math.min(Math.max(whole(raw.island) ?? 0, 0), lastIsland),
    at: Math.min(Math.max(whole(raw.at) ?? 0, 0), aboard.length),
    aboard,
    ...(back.length > 0 ? { back } : {}),
  };
}
