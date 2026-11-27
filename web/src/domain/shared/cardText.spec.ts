// Requirements: IKI-5-R7, IKI-34-R5, IKI-34-R19
import { describe, expect, it } from 'vitest';
import { CardText } from './cardText';

describe('CardText', () => {
  it('keeps ordinary text as it is', () => {
    expect(CardText.create('Teaching someone a skill').value).toBe('Teaching someone a skill');
  });

  it('collapses repeated whitespace and trims the ends (IKI-5-R7)', () => {
    expect(CardText.create('  restoring   old\tbikes \n').value).toBe('restoring old bikes');
  });

  it('allows 80 characters and refuses 81, counted after cleaning (IKI-5-R7, IKI-34-R5)', () => {
    expect(CardText.create('a'.repeat(80)).value).toHaveLength(80);
    expect(CardText.create('  ' + 'a'.repeat(80) + '  ').value).toHaveLength(80);
    expect(() => CardText.create('a'.repeat(81))).toThrow('Card text is at most 80 characters');
  });

  it('refuses text with nothing in it (IKI-34-R5)', () => {
    expect(() => CardText.create('')).toThrow('Card text cannot be empty');
    expect(() => CardText.create('  \n\t ')).toThrow('Card text cannot be empty');
  });

  it('refuses anything that is not text', () => {
    expect(() => CardText.create(42 as unknown as string)).toThrow('Card text cannot be empty');
    expect(() => CardText.create(undefined as unknown as string)).toThrow('Card text cannot be empty');
  });

  it('says without throwing whether text would make a card', () => {
    expect(CardText.isValid('a few words')).toBe(true);
    expect(CardText.isValid('   ')).toBe(false);
    expect(CardText.isValid('a'.repeat(81))).toBe(false);
  });

  it('is compared by value and cannot be changed (IKI-34-R5)', () => {
    expect(CardText.create(' a  b ').equals(CardText.create('a b'))).toBe(true);
    expect(CardText.create('a').equals(CardText.create('b'))).toBe(false);
    expect(Object.isFrozen(CardText.create('a'))).toBe(true);
  });

  it('states the limit', () => {
    expect(CardText.maxLength).toBe(80);
  });
});
