// Requirements: IKI-8-R1, IKI-8-R2, IKI-8-R3, IKI-8-R4
import { describe, expect, it } from 'vitest';
import { CircleSet } from './circleSet';
import { Region } from './region';

// The table of IKI-8, copied from the ticket.
const table: [string, string, string][] = [
  ['love', 'What you love', 'Pure enjoyment so far. Could it become a skill, help someone, or earn?'],
  ['good', 'What you are good at', 'A strength on its own. Do you enjoy it? Does anyone need it?'],
  ['needs', 'What the world needs', 'A need you have noticed. Where could you fit into it?'],
  ['paid', 'What you can be paid for', 'A way to earn. Is there any joy or purpose in it for you?'],
  ['love+good', 'Passion', 'You love it and you are good at it.'],
  ['love+needs', 'Mission', 'You love it and the world needs it.'],
  ['good+paid', 'Profession', 'You are good at it and it can pay.'],
  ['needs+paid', 'Vocation', 'The world needs it and it can pay.'],
  ['love+good+needs', 'Loved, skilled and needed', 'Fulfilling and useful, but nobody is paying for it yet.'],
  ['love+good+paid', 'Loved, skilled and paid', 'Satisfying and it pays, but who else does it help?'],
  ['love+needs+paid', 'Loved, needed and paid', 'Exciting and worthwhile, but the skill is still growing.'],
  ['good+needs+paid', 'Skilled, needed and paid', 'Dependable and useful, but it does not light you up.'],
  ['love+paid', 'Loved and paid', 'You would enjoy it and it could pay. Are you good at it yet, and who needs it?'],
  ['good+needs', 'Skilled and needed', 'You can do it and it matters. Would you enjoy it, and could it pay?'],
  ['love+good+needs+paid', 'Ikigai', 'You love it, you are good at it, the world needs it, and it can pay.'],
];

describe('Region', () => {
  it.each(table)('for %s is named "%s" with its note (IKI-8-R2)', (key, name, note) => {
    const region = Region.from(CircleSet.fromKey(key));
    expect(region.key).toBe(key);
    expect(region.name).toBe(name);
    expect(region.note).toBe(note);
  });

  it('exists for every one of the 15 circle sets, each with a different name (IKI-8-R1)', () => {
    const regions = CircleSet.all().map((set) => Region.from(set));
    expect(new Set(regions.map((r) => r.name)).size).toBe(15);
    expect(regions.map((r) => r.key).sort()).toEqual(table.map(([key]) => key).sort());
  });

  it('is found from circles in any order (IKI-8-R1)', () => {
    expect(Region.from(CircleSet.of(['paid', 'love', 'good'])).key).toBe('love+good+paid');
  });

  it('treats only the four-circle region as Ikigai (IKI-8-R3)', () => {
    const ikigai = CircleSet.all().map((s) => Region.from(s)).filter((r) => r.isIkigai);
    expect(ikigai.map((r) => r.key)).toEqual(['love+good+needs+paid']);
  });

  it('treats love with paid, and good with needs, as the opposite pairs (IKI-8-R4)', () => {
    const pairs = CircleSet.all().map((s) => Region.from(s)).filter((r) => r.isOppositePair);
    expect(pairs.map((r) => r.key).sort()).toEqual(['good+needs', 'love+paid']);
  });

  it('cannot be changed', () => {
    expect(Object.isFrozen(Region.from(CircleSet.of(['love'])))).toBe(true);
  });
});
