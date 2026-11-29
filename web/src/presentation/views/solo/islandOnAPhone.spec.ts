// Requirements: IKI-62-R34, IKI-63-R1
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IslandView } from '@/application/queries/voyage';
import IslandScreen from './IslandScreen.vue';
import soloViewSource from './SoloView.vue?raw';
import islandSource from './IslandScreen.vue?raw';

const island: IslandView = {
  stage: 'island', island: 1, islands: 4, circle: 'love', card: { text: 'Making music', own: false }, position: 0, total: 6, inCircle: 0,
  canUndo: false, remark: null, last: false,
};
type Scrolling = { scrollIntoView?: (options?: ScrollIntoViewOptions) => void };

/** Shows an island on a screen of this width, and says how it was scrolled. */
function shown(narrow: boolean) {
  const scrolled = vi.fn();
  (Element.prototype as Scrolling).scrollIntoView = scrolled;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: narrow && query === '(max-width: 520px)' }));
  const wrapper = mount(IslandScreen, { props: { island }, attachTo: document.body });
  const root = wrapper.element;
  wrapper.unmount();
  return { scrolled, root };
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as Scrolling).scrollIntoView;
});

describe('an island on a phone', () => {
  it('is scrolled to its heading when it is shown, so that the card is in view (IKI-62-R34)', () => {
    const { scrolled, root } = shown(true);
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled).toHaveBeenCalledWith({ block: 'start' });
    expect(scrolled.mock.instances[0]).toBe(root);
  });

  it('is left where it is on a wider screen', () => {
    expect(shown(false).scrolled).not.toHaveBeenCalled();
  });

  it('keeps the two answers at the foot of the screen (IKI-62-R34)', () => {
    const style = islandSource.replace(/\s+/g, ' ');
    expect(style).toMatch(/@media \(max-width: 520px\) \{[^@]*\.decide \{ position: sticky; bottom: 0;/);
  });
});

describe('each island of a voyage', () => {
  it('is a screen of its own, so that it arrives as one (IKI-63-R1)', () => {
    expect(soloViewSource.replace(/\s+/g, ' ')).toContain('<IslandScreen v-else-if="voyage?.stage === \'island\'" :key="`island-${voyage.island}`"');
  });
});
