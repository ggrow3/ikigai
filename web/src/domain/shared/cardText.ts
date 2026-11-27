/**
 * The short statement on a card: repeated whitespace collapsed, the ends trimmed, never empty and at most
 * 80 characters (IKI-5-R7). Compared by value and unchangeable (IKI-34-R5).
 */
export class CardText {
  static readonly maxLength = 80;

  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  /** Cleans the text and makes a card text from it. Fails if nothing is left or it is too long. */
  static create(raw: string): CardText {
    const cleaned = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
    if (cleaned.length === 0) throw new RangeError('Card text cannot be empty');
    if (cleaned.length > CardText.maxLength) throw new RangeError(`Card text is at most ${CardText.maxLength} characters`);
    return new CardText(cleaned);
  }

  /** Whether the text would make a card, without failing. */
  static isValid(raw: string): boolean {
    try {
      CardText.create(raw);
      return true;
    } catch {
      return false;
    }
  }

  equals(other: CardText): boolean {
    return this.value === other.value;
  }
}
