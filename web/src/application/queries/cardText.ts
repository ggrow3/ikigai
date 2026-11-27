// What the screens need to know about card text, so that they do not reach into the domain (IKI-30).
import { CardText } from '@/domain/shared/cardText';

/** The most characters a card can hold (IKI-5-R7). */
export const cardTextMax = CardText.maxLength;

/** Whether what has been typed would make a card. */
export function isCardText(raw: string): boolean {
  return CardText.isValid(raw);
}
