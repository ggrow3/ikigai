// The design tokens (IKI-53-R1): every colour, size, spacing step, radius and duration the client uses.
// This is the only file where such values are written. Components use them as CSS variables.
import type { Circle } from '@/domain/shared/circle';
import { channels, contrast } from './contrast';

export const tokens = {
  // Colours, from the prototype.
  'colour.background': '#faf5ee',
  'colour.surface': '#ffffff',
  'colour.ink': '#2a211c',
  'colour.muted': '#6b5f57',
  'colour.line': '#e2d8cb',
  // Drawn around each circle, so that the yellow one can be seen against the page (IKI-53-R20).
  'colour.outline': '#2a211c',
  // One colour for each circle (IKI-53-R4).
  'colour.circle.love': '#2baa8a',
  'colour.circle.good': '#f9c51d',
  'colour.circle.needs': '#e43f85',
  'colour.circle.paid': '#df5f1e',
  // The text colour to use on each circle colour (IKI-53-R5). The ink colour falls short of 4.5 to 1 on needs and
  // paid, so those two use a darker one.
  'colour.onCircle.love': '#2a211c',
  'colour.onCircle.good': '#2a211c',
  'colour.onCircle.needs': '#0f0a08',
  'colour.onCircle.paid': '#0f0a08',

  'radius.card': '18px',
  'radius.control': '14px',
  'radius.pill': '999px',
  'border.thin': '1px',
  'border.thick': '2px',

  'space.1': '4px',
  'space.2': '8px',
  'space.3': '12px',
  'space.4': '16px',
  'space.5': '24px',
  'space.6': '32px',

  'size.page': '980px',
  'size.measure': '560px',
  'size.card': '600px',
  'size.column': '390px',
  'size.progress': '8px',
  'size.dot': '14px',
  'size.swatch': '56px',
  'size.tile': '150px',
  'size.icon': '20px',
  'size.phone': '375px',
  'size.tablet': '768px',

  'type.family': 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  'type.small': '0.85rem',
  'type.body': '1rem',
  'type.card': '1.25rem',
  'type.title': '1.6rem',
  'type.root': '17px',
  'type.tracking': '0.08em',

  'shadow.card': '0 2px 0 #e2d8cb, 0 18px 40px -22px rgba(60, 40, 20, 0.45)',

  'motion.fast': '150ms',
  'motion.slow': '300ms',

  // The printed sheets (IKI-36, IKI-37, IKI-38). A card is standard poker size, and no text is nearer than the
  // inset to its edge. Type on a card steps down to 11 point and no further; the rules are set in 10 point.
  'print.cardWidth': '63mm',
  'print.cardHeight': '88mm',
  'print.cardInset': '4mm',
  'print.a4Width': '210mm',
  'print.a4Height': '297mm',
  'print.letterWidth': '215.9mm',
  'print.letterHeight': '279.4mm',
  'print.margin': '12mm',
  'print.cropMark': '4mm',
  'print.cropGap': '1.5mm',
  'print.line': '0.3mm',
  'print.stripe': '1.6mm',
  'print.dot': '0.4mm',
  'print.band': '7mm',
  'print.ruleGap': '8mm',
  'print.tick': '5mm',
  'print.token': '34mm',
  'print.matDiagram': '70mm',
  'print.typeLarge': '16pt',
  'print.typeMedium': '13pt',
  'print.typeSmall': '11pt',
  'print.typeRules': '10pt',
  'print.typeHead': '8pt',
  'print.typeTitle': '15pt',
  'print.previewZoom': '0.4',
} as const;

export type TokenName = keyof typeof tokens;

/** The colour and the text colour of each circle. */
export const circleTokens: Record<Circle, { colour: TokenName; text: TokenName }> = {
  love: { colour: 'colour.circle.love', text: 'colour.onCircle.love' },
  good: { colour: 'colour.circle.good', text: 'colour.onCircle.good' },
  needs: { colour: 'colour.circle.needs', text: 'colour.onCircle.needs' },
  paid: { colour: 'colour.circle.paid', text: 'colour.onCircle.paid' },
};

/** The tokens that may be used as the colour of text. No circle colour is among them (IKI-53-R6). */
export const textColourTokens: TokenName[] = [
  'colour.ink', 'colour.muted',
  'colour.onCircle.love', 'colour.onCircle.good', 'colour.onCircle.needs', 'colour.onCircle.paid',
];

/** The CSS variable for a token: colour.onCircle.love becomes --colour-on-circle-love. */
export function cssName(token: string): string {
  return '--' + token.replace(/\./g, '-').replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
}

/** Every token as a CSS variable and its value. */
export function cssVariables(): Record<string, string> {
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [cssName(name), value]));
}

/** The colour that overlapping circles of these colours give, as the diagram's multiply blend does. */
export function blend(colours: string[]): string {
  const mixed = colours.map(channels).reduce((a, b) => [(a[0] * b[0]) / 255, (a[1] * b[1]) / 255, (a[2] * b[2]) / 255]);
  return '#' + mixed.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/**
 * The token for text placed where these circles overlap in the diagram. On one circle it is that circle's paired
 * text colour (IKI-53-R5). On an overlap it is the lightest or the darkest colour, whichever stands out more.
 */
export function textOnRegion(circles: readonly Circle[]): TokenName {
  if (circles.length === 1) return circleTokens[circles[0]!].text;
  const background = blend(circles.map((c) => tokens[circleTokens[c].colour]));
  const light: TokenName = 'colour.surface';
  const dark: TokenName = 'colour.onCircle.paid';
  return contrast(tokens[light], background) >= contrast(tokens[dark], background) ? light : dark;
}
