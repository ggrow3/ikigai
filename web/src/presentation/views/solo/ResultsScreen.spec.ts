// Requirements: IKI-9-R6, IKI-9-R7, IKI-10-R2, IKI-10-R3, IKI-10-R4, IKI-10-R5, IKI-10-R6, IKI-10-R7
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { sampleResults } from '@/application/queries/soloResults';
import type { Circle } from '@/domain/shared/circle';
import ResultsScreen from './ResultsScreen.vue';

type Sample = Parameters<typeof sampleResults>[0][number];
const show = (...samples: Sample[]) => mount(ResultsScreen, { props: { results: sampleResults(samples) }, attachTo: document.body });
const all: Circle[] = ['love', 'good', 'needs', 'paid'];
const button = (wrapper: ReturnType<typeof show>, name: string) => wrapper.findAll('button').find((b) => b.text() === name);
const headings = (wrapper: ReturnType<typeof show>) => wrapper.findAll('.summary h2').map((h) => h.text());

describe('ResultsScreen', () => {
  it('opens with the Ikigai region selected and its card listed (IKI-9-R7)', () => {
    const wrapper = show({ text: 'Teaching someone a skill', circles: all });
    expect(wrapper.find('.chosen h2').text()).toBe('Ikigai');
    expect(wrapper.find('.chosen').text()).toContain('1 card');
    expect(wrapper.find('.chosen').text()).toContain('Teaching someone a skill');
    expect(wrapper.find('[aria-pressed="true"]').attributes('aria-label')).toBe('Ikigai: 1 card');
  });

  it('shows the name, note, count and cards of a region when it is chosen (IKI-9-R6)', async () => {
    const wrapper = show({ text: 'Looking after the allotment', circles: ['love', 'needs'] });
    expect(wrapper.find('.chosen').text()).toContain('No cards here.');
    await wrapper.find('[aria-label="Mission: 1 card"]').trigger('keydown', { key: 'Enter' });
    const panel = wrapper.find('.chosen');
    expect(panel.find('h2').text()).toBe('Mission');
    expect(panel.text()).toContain('You love it and the world needs it.');
    expect(panel.text()).toContain('1 card');
    expect(panel.text()).toContain('Looking after the allotment');
    expect(wrapper.find('[aria-pressed="true"]').attributes('aria-label')).toBe('Mission: 1 card');
  });

  it('says how many ikigai candidates there are (IKI-10-R4)', () => {
    expect(show({ text: 'Teaching', circles: all }).find('.lead').text()).toBe('1 card landed in all four circles. This is your ikigai candidate.');
    expect(show({ text: 'Teaching', circles: all }, { text: 'Mending', circles: all }).find('.lead').text())
      .toBe('2 cards landed in all four circles. These are your ikigai candidates.');
  });

  it('names the fullest overlap when there is no ikigai card (IKI-10-R5)', () => {
    const passion = (text: string): Sample => ({ text, circles: ['love', 'good'] });
    const wrapper = show(passion('One'), passion('Two'), passion('Three'), { text: 'Four', circles: ['love', 'needs'] });
    expect(wrapper.find('.lead').text()).toBe('No card sits in all four circles yet. Your fullest overlap is Passion (3 cards). Which of those could grow into the missing circles?');
  });

  it('tells the player to go back when nothing is kept (IKI-10-R6)', () => {
    const wrapper = show();
    expect(wrapper.find('.lead').text()).toBe('You have not kept any cards yet. Go back to the cards and place a few.');
    expect(headings(wrapper)).toEqual(['Ikigai']);
    expect(wrapper.find('.summary').text()).toContain('Nothing in all four circles yet.');
  });

  it('leaves out the headings of sections with no cards (IKI-10-R2)', () => {
    const wrapper = show({ text: 'Cooking', circles: ['love', 'good'] }, { text: 'Music', circles: ['love', 'paid'] }, { text: 'Walks', circles: ['love'] });
    expect(headings(wrapper)).toEqual(['Ikigai', 'Two circles', 'Nearly there', 'One circle so far']);
    expect(wrapper.find('.summary').text()).not.toContain('One circle away');
  });

  it('tags cards the player wrote as yours and cards from a friend as friend (IKI-10-R3)', () => {
    const wrapper = show({ text: 'From the deck', circles: ['love'] }, { text: 'My own', circles: ['love'], source: 'own' },
      { text: 'My answer', circles: ['love'], source: 'prompt' }, { text: 'They said', circles: ['love'], source: 'friend' });
    const tags = wrapper.findAll('.summary li').map((li) => li.find('.tag').exists() ? li.find('.tag').text() : null);
    expect(tags).toEqual([null, 'yours', 'yours', 'friend']);
  });

  it('erases nothing until Yes, start over is pressed (IKI-10-R7)', async () => {
    const wrapper = show({ text: 'Teaching', circles: all });
    expect(button(wrapper, 'Yes, start over')).toBeUndefined();
    await button(wrapper, 'Play again')!.trigger('click');
    expect(wrapper.emitted('playAgain')).toBeUndefined();
    expect(wrapper.text()).toContain('Erase these cards?');
    await button(wrapper, 'No')!.trigger('click');
    expect(wrapper.emitted('playAgain')).toBeUndefined();
    expect(button(wrapper, 'Yes, start over')).toBeUndefined();
    await button(wrapper, 'Play again')!.trigger('click');
    await button(wrapper, 'Yes, start over')!.trigger('click');
    expect(wrapper.emitted('playAgain')).toHaveLength(1);
  });

  it('asks to go back to the cards', async () => {
    const wrapper = show();
    await button(wrapper, 'Back to the cards')!.trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
  });
});
