// The commands of the print page (IKI-39). Each changes the options in the store and keeps them for the next
// visit (IKI-39-R8).
import { cleanPrintOptions, suggestedTables, withCustomCard, type PrintOptions } from '@/domain/print/printPlan';
import { ports } from '../ports';
import { soloCardsToPrint } from '../queries/print';
import { usePrintStore } from '../stores/printStore';

/** Opens the print page with the options kept on this device, or the defaults for the place (IKI-39-R1). */
export function openPrintPage(locale: string): void {
  usePrintStore().replace(cleanPrintOptions(ports().printOptions?.load() ?? null, locale));
}

function keep(next: PrintOptions): void {
  usePrintStore().replace(next);
  ports().printOptions?.save(next);
}

/**
 * Changes some of the options. When the number of players changes, the number of tables is set to what is
 * suggested for it: one table up to 8 players, more from 9 (IKI-40-R25). The host can then choose otherwise.
 */
export function changePrintOptions(change: Partial<PrintOptions>): void {
  const now = usePrintStore().options;
  const players = change.players ?? now.players;
  const tables = change.tables ?? (change.players !== undefined && change.players !== now.players ? suggestedTables(players) : now.tables);
  keep(cleanPrintOptions({ ...now, ...change, include: { ...now.include, ...change.include }, tables }, ''));
}

/** Adds a card of the host's own to the deck to print. False when the text is not a card (IKI-39-R4). */
export function addCustomCard(raw: string): boolean {
  const now = usePrintStore().options;
  const result = withCustomCard(now.customCards, raw);
  if (result.ok) keep({ ...now, customCards: result.cards });
  return result.ok;
}

export function removeCustomCard(text: string): void {
  const now = usePrintStore().options;
  keep({ ...now, customCards: now.customCards.filter((card) => card !== text) });
}

/** Adds the cards the host wrote in their solo game. Says how many were new (IKI-39-R5). */
export function addSoloCardsToPrint(): number {
  const now = usePrintStore().options;
  const cards = soloCardsToPrint().reduce((kept, text) => withCustomCard(kept, text).cards, now.customCards);
  if (cards.length !== now.customCards.length) keep({ ...now, customCards: cards });
  return cards.length - now.customCards.length;
}
