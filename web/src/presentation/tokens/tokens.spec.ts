// Requirements: IKI-53-R1, IKI-53-R4, IKI-53-R5, IKI-53-R6, IKI-53-R10
import { describe, expect, it } from 'vitest';
import { contrast } from './contrast';
import { blend, circleTokens, cssName, cssVariables, textColourTokens, tokens } from './tokens';

describe('design tokens', () => {
  it('start from the values of the prototype (IKI-53-R1)', () => {
    expect(tokens).toMatchObject({
      'colour.background': '#faf5ee',
      'colour.surface': '#ffffff',
      'colour.ink': '#2a211c',
      'colour.muted': '#6b5f57',
      'colour.line': '#e2d8cb',
      'colour.circle.love': '#2baa8a',
      'colour.circle.good': '#f9c51d',
      'colour.circle.needs': '#e43f85',
      'colour.circle.paid': '#df5f1e',
      'radius.card': '18px',
      'radius.control': '14px',
      'radius.pill': '999px',
      'space.1': '4px',
      'space.2': '8px',
      'space.3': '12px',
      'space.4': '16px',
      'space.5': '24px',
      'space.6': '32px',
      'type.small': '0.85rem',
      'type.body': '1rem',
      'type.card': '1.25rem',
      'type.title': '1.6rem',
      'motion.fast': '150ms',
      'motion.slow': '300ms',
    });
  });

  it('give each circle one colour and one paired text colour (IKI-53-R4, IKI-53-R5)', () => {
    expect(Object.keys(circleTokens)).toEqual(['love', 'good', 'needs', 'paid']);
    for (const [circle, pair] of Object.entries(circleTokens)) {
      expect(pair.colour).toBe(`colour.circle.${circle}`);
      expect(pair.text).toBe(`colour.onCircle.${circle}`);
      expect(tokens[pair.colour]).toBeDefined();
      expect(tokens[pair.text]).toBeDefined();
    }
  });

  it('pair every circle colour with text that reaches 4.5 to 1 on it (IKI-53-R5)', () => {
    for (const pair of Object.values(circleTokens))
      expect(contrast(tokens[pair.text], tokens[pair.colour])).toBeGreaterThanOrEqual(4.5);
  });

  it('never offer a circle colour as a text colour (IKI-53-R6)', () => {
    const circleColours = Object.values(circleTokens).map((p) => tokens[p.colour]);
    for (const name of textColourTokens) expect(circleColours).not.toContain(tokens[name]);
  });

  it('keep body text readable on the page and on cards', () => {
    for (const text of ['colour.ink', 'colour.muted'] as const)
      for (const behind of ['colour.background', 'colour.surface'] as const)
        expect(contrast(tokens[text], tokens[behind])).toBeGreaterThanOrEqual(4.5);
  });

  it('give every circle an outline that can be seen against the page (IKI-53-R20)', () => {
    expect(contrast(tokens['colour.outline'], tokens['colour.background'])).toBeGreaterThanOrEqual(3);
  });

  it('use one typeface family (IKI-53-R10)', () => {
    expect(Object.keys(tokens).filter((n) => n.startsWith('type.family'))).toEqual(['type.family']);
  });
});

describe('cssName', () => {
  it('turns a token name into a CSS variable name', () => {
    expect(cssName('colour.circle.love')).toBe('--colour-circle-love');
    expect(cssName('colour.onCircle.needs')).toBe('--colour-on-circle-needs');
    expect(cssName('space.1')).toBe('--space-1');
  });
});

describe('cssVariables', () => {
  it('holds one variable for every token, with the token value', () => {
    const variables = cssVariables();
    expect(Object.keys(variables)).toHaveLength(Object.keys(tokens).length);
    expect(variables['--colour-circle-good']).toBe('#f9c51d');
    expect(variables['--radius-card']).toBe('18px');
  });
});

describe('blend', () => {
  it('gives a colour unchanged when it is the only one', () => {
    expect(blend(['#2baa8a'])).toBe('#2baa8a');
  });

  it('multiplies colours the way overlapping circles do in the diagram', () => {
    expect(blend(['#ffffff', '#e43f85'])).toBe('#e43f85');
    expect(blend(['#000000', '#e43f85'])).toBe('#000000');
    expect(blend(['#808080', '#808080'])).toBe('#404040');
  });

  it('does not depend on the order of the colours', () => {
    expect(blend(['#2baa8a', '#f9c51d', '#df5f1e'])).toBe(blend(['#df5f1e', '#2baa8a', '#f9c51d']));
  });
});
