// Requirements: IKI-63-R1, IKI-63-R2, IKI-63-R3, IKI-63-R5, IKI-63-R6, IKI-63-R7, IKI-63-R8
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import appSource from '../App.vue?raw';
import IkigaiDiagram from './components/IkigaiDiagram.vue';
import { tokens } from './tokens/tokens';

// The source of every component and view, as it is written. Motion is CSS, which a test cannot run, so the tests
// read it instead. The shared stylesheet is read from the disk: the test runner hands a test an empty stylesheet.
const baseSource = readFileSync(join(__dirname, 'base.css'), 'utf8');
const sources = import.meta.glob('./**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const read = (file: string) => sources[`./${file}`]!;
const spaced = (text: string) => text.replace(/\s+/g, ' ');
const base = spaced(baseSource);
const views = Object.keys(sources).map((file) => file.replace(/^\.\//, ''));
const milliseconds = (token: string) => Number(/^(\d+)ms$/.exec(token)![1]);

describe('the motion tokens', () => {
  it('are two, and neither is longer than 300 milliseconds (IKI-63-R6, IKI-53-R12)', () => {
    const motion = Object.entries(tokens).filter(([name]) => name.startsWith('motion.'));
    expect(motion.map(([name]) => name)).toEqual(['motion.fast', 'motion.slow']);
    for (const [, value] of motion) expect(milliseconds(value)).toBeLessThanOrEqual(300);
  });
});

describe('a screen', () => {
  it('arrives with a rise and a fade that take their time from motion.slow (IKI-63-R1, IKI-63-R7)', () => {
    expect(base).toContain('main > section, main > .phase > section { animation: arrive var(--motion-slow) ease-out; }');
    expect(base).toMatch(/@keyframes arrive \{ from \{ opacity: 0; transform: translateY\(var\(--space-\d\)\); \} to \{ opacity: 1; transform: none; \} \}/);
  });

  it('is never held back while another leaves: only the card at an island is animated as it goes (IKI-63-R2, IKI-63-R3)', () => {
    expect(views.length).toBeGreaterThan(40);
    const leaving = views.filter((file) => /leave-active|leave-to|mode="out-in"/.test(read(file)));
    expect(leaving).toEqual(['views/solo/IslandScreen.vue']);
    expect(read('views/solo/IslandScreen.vue')).not.toContain('out-in');
    expect(appSource).not.toMatch(/<Transition|<transition/);
  });
});

describe('reduced motion', () => {
  it('turns off every animation and every transition, in the stylesheet every screen shares (IKI-63-R8)', () => {
    expect(base).toContain('@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }');
  });
});

describe('the diagram', () => {
  const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: null } });
  const stepOf = (label: string) => wrapper.find(`[aria-label^="${label}:"]`).classes().find((name) => name.startsWith('step-'));

  it('shows the counts of its regions in turn: one circle, then two, then three, the centre last (IKI-63-R5)', () => {
    expect(['What you love', 'What you are good at', 'What the world needs', 'What you can be paid for'].map(stepOf)).toEqual(['step-1', 'step-1', 'step-1', 'step-1']);
    expect(['Passion', 'Mission', 'Profession', 'Vocation'].map(stepOf)).toEqual(['step-2', 'step-2', 'step-2', 'step-2']);
    expect(stepOf('Ikigai')).toBe('step-4');
    expect(wrapper.findAll('.region.step-3')).toHaveLength(4);
    expect(wrapper.findAll('.region')).toHaveLength(13);
  });

  it('takes five moves of motion.slow, one after another: 1.5 seconds in all (IKI-63-R6, IKI-63-R7)', () => {
    const style = spaced(read('components/IkigaiDiagram.vue'));
    // The circles come together first. Then each step waits for the steps before it.
    expect(style).toContain('animation: gather var(--motion-slow) ease-out backwards;');
    expect(style).toContain('animation: appear var(--motion-slow) ease-out backwards;');
    const delays = [...style.matchAll(/\.step-(\d) \{ animation-delay: calc\(var\(--motion-slow\) \* (\d)\); \}/g)].map((match) => [Number(match[1]), Number(match[2])]);
    expect(delays).toEqual([[1, 1], [2, 2], [3, 3], [4, 4]]);
    const last = Math.max(...delays.map(([, wait]) => wait!));
    expect((last + 1) * milliseconds(tokens['motion.slow'])).toBe(1500);
  });
});
