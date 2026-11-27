// Requirements: IKI-9-R2, IKI-9-R3, IKI-9-R5, IKI-9-R6, IKI-9-R8, IKI-12-R4
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import IkigaiDiagram from './IkigaiDiagram.vue';

const cards = (...keys: string[]) => keys.map((key) => ({ region: { key } }));
const badge = (wrapper: ReturnType<typeof mount>, name: string) => wrapper.findAll('[role="button"]').find((b) => b.attributes('aria-label')!.startsWith(name + ':'))!;

describe('IkigaiDiagram', () => {
  it('draws from a list of cards alone (IKI-9-R8)', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: null } });
    expect(wrapper.findAll('.discs circle')).toHaveLength(4);
    expect(wrapper.findAll('[role="button"]')).toHaveLength(13);
  });

  it('shows a count badge in each of the 13 regions, named with its count (IKI-9-R2)', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: cards('love+good', 'love+good', 'love'), selected: null } });
    expect(badge(wrapper, 'Passion').attributes('aria-label')).toBe('Passion: 2 cards');
    expect(badge(wrapper, 'Passion').find('.count').text()).toBe('2');
    expect(badge(wrapper, 'What you love').attributes('aria-label')).toBe('What you love: 1 card');
    expect(badge(wrapper, 'Ikigai').attributes('aria-label')).toBe('Ikigai: 0 cards');
  });

  it('dims the badge of a region with no cards and shows 0 (IKI-9-R3)', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: cards('love+good'), selected: null } });
    expect(badge(wrapper, 'Vocation').classes()).toContain('zero');
    expect(badge(wrapper, 'Vocation').find('.count').text()).toBe('0');
    expect(badge(wrapper, 'Passion').classes()).not.toContain('zero');
  });

  it('does not count cards of the opposite pairs anywhere', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: cards('love+paid', 'good+needs'), selected: null } });
    for (const b of wrapper.findAll('[role="button"]')) expect(b.find('.count').text()).toBe('0');
  });

  it('says which region the player chose with Enter or Space, and keeps no selection itself (IKI-9-R5, IKI-9-R8)', async () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: null } });
    await badge(wrapper, 'Mission').trigger('keydown', { key: 'Enter' });
    await badge(wrapper, 'Vocation').trigger('keydown', { key: ' ' });
    await badge(wrapper, 'Passion').trigger('keydown', { key: 'a' });
    expect(wrapper.emitted('select')).toEqual([['love+needs'], ['needs+paid']]);
    expect(wrapper.findAll('[aria-pressed="true"]')).toHaveLength(0);
  });

  it('says which region was chosen when its badge is clicked', async () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: null } });
    await badge(wrapper, 'Loved, skilled and paid').trigger('click');
    expect(wrapper.emitted('select')).toEqual([['love+good+paid']]);
  });

  it('marks the selected region as pressed, and only that one (IKI-9-R6, IKI-12-R4)', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: 'love+needs' } });
    const pressed = wrapper.findAll('[aria-pressed="true"]');
    expect(pressed).toHaveLength(1);
    expect(pressed[0]!.attributes('aria-label')).toBe('Mission: 0 cards');
    expect(pressed[0]!.classes()).toContain('selected');
  });

  it('can be reached with the keyboard at every badge', () => {
    const wrapper = mount(IkigaiDiagram, { props: { cards: [], selected: null } });
    for (const b of wrapper.findAll('[role="button"]')) expect(b.attributes('tabindex')).toBe('0');
  });
});
