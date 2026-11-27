import type { CircleSet } from './circleSet';

/** The name and note of each region, from the table in IKI-8. */
const table: Record<string, { name: string; note: string }> = {
  'love': { name: 'What you love', note: 'Pure enjoyment so far. Could it become a skill, help someone, or earn?' },
  'good': { name: 'What you are good at', note: 'A strength on its own. Do you enjoy it? Does anyone need it?' },
  'needs': { name: 'What the world needs', note: 'A need you have noticed. Where could you fit into it?' },
  'paid': { name: 'What you can be paid for', note: 'A way to earn. Is there any joy or purpose in it for you?' },
  'love+good': { name: 'Passion', note: 'You love it and you are good at it.' },
  'love+needs': { name: 'Mission', note: 'You love it and the world needs it.' },
  'good+paid': { name: 'Profession', note: 'You are good at it and it can pay.' },
  'needs+paid': { name: 'Vocation', note: 'The world needs it and it can pay.' },
  'love+good+needs': { name: 'Loved, skilled and needed', note: 'Fulfilling and useful, but nobody is paying for it yet.' },
  'love+good+paid': { name: 'Loved, skilled and paid', note: 'Satisfying and it pays, but who else does it help?' },
  'love+needs+paid': { name: 'Loved, needed and paid', note: 'Exciting and worthwhile, but the skill is still growing.' },
  'good+needs+paid': { name: 'Skilled, needed and paid', note: 'Dependable and useful, but it does not light you up.' },
  'love+paid': { name: 'Loved and paid', note: 'You would enjoy it and it could pay. Are you good at it yet, and who needs it?' },
  'good+needs': { name: 'Skilled and needed', note: 'You can do it and it matters. Would you enjoy it, and could it pay?' },
  'love+good+needs+paid': { name: 'Ikigai', note: 'You love it, you are good at it, the world needs it, and it can pay.' },
};

/** The named area a circle set belongs to, for example Passion or Ikigai (IKI-8). */
export class Region {
  private constructor(
    readonly key: string,
    readonly name: string,
    readonly note: string,
  ) {
    Object.freeze(this);
  }

  static from(circleSet: CircleSet): Region {
    const row = table[circleSet.key]!;
    return new Region(circleSet.key, row.name, row.note);
  }

  /** The region of cards that are in all four circles (IKI-8-R3). */
  get isIkigai(): boolean {
    return this.key === 'love+good+needs+paid';
  }

  /** The two pairs of circles that face each other and so have no area on the diagram (IKI-8-R4). */
  get isOppositePair(): boolean {
    return this.key === 'love+paid' || this.key === 'good+needs';
  }
}
