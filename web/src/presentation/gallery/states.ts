// The sample data the gallery shows each built screen with (IKI-51-R10, IKI-51-R11): its empty, typical and full
// states where it has them.
import type { Component } from 'vue';
import { sampleResults } from '@/application/queries/soloResults';
import type { Circle } from '@/domain/shared/circle';
import ResultsScreen from '../views/solo/ResultsScreen.vue';
import SortingScreen from '../views/solo/SortingScreen.vue';
import StartScreen from '../views/solo/StartScreen.vue';

export interface GalleryState {
  name: string;
  component: Component;
  props: Record<string, unknown>;
}

const none = { love: 0, good: 0, needs: 0, paid: 0 };

const everyRegion: Circle[][] = Array.from({ length: 15 }, (_, i) => (['love', 'good', 'needs', 'paid'] as Circle[]).filter((_, bit) => (i + 1) & (1 << bit)));
const typical = sampleResults([
  { text: 'Teaching someone a skill', circles: ['love', 'good', 'needs', 'paid'] },
  { text: 'Cooking for other people', circles: ['love', 'good'] },
  { text: 'Solving a tricky puzzle', circles: ['love', 'good'] },
  { text: 'Making my sister laugh', circles: ['love', 'good'], source: 'friend' },
  { text: 'Looking after the allotment', circles: ['love', 'needs'], source: 'own' },
  { text: 'Fixing what is broken', circles: ['good', 'paid'] },
  { text: 'Explaining complicated ideas simply', circles: ['love', 'good', 'needs'] },
  { text: 'Planning a big event', circles: ['good', 'needs', 'paid'] },
  { text: 'Playing music', circles: ['love', 'paid'], source: 'prompt' },
  { text: 'Long walks', circles: ['love'] },
  { text: 'Spreadsheets', circles: ['paid'] },
]);

export const galleryStates: Record<string, GalleryState[]> = {
  start: [
    { name: 'No saved game', component: StartScreen, props: { savedCards: null } },
    { name: 'A saved game with 19 cards kept', component: StartScreen, props: { savedCards: 19 } },
    { name: 'A saved game with 1 card kept', component: StartScreen, props: { savedCards: 1 } },
  ],
  sorting: [
    { name: 'First card, nothing kept', component: SortingScreen,
      props: { position: 0, total: 20, item: { kind: 'deck', text: 'Fixing what is broken' }, keptIn: none, keptCards: 0 } },
    { name: 'Part way through', component: SortingScreen,
      props: { position: 11, total: 45, item: { kind: 'deck', text: 'Explaining complicated ideas simply' }, keptIn: { love: 3, good: 5, needs: 2, paid: 4 }, keptCards: 8 } },
    { name: 'The longest card text', component: SortingScreen,
      props: { position: 3, total: 20, item: { kind: 'deck', text: 'Supercalifragilisticexpialidocious and other very long words that fill the card' }, keptIn: { love: 12, good: 10, needs: 11, paid: 10 }, keptCards: 14 } },
    { name: 'A prompt card', component: SortingScreen,
      props: { position: 5, total: 20, item: { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' }, keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3 } },
    { name: 'Deck finished', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: { love: 6, good: 7, needs: 4, paid: 5 }, keptCards: 12 } },
    { name: 'Deck finished with nothing kept', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: none, keptCards: 0 } },
  ],
  results: [
    { name: 'Nothing kept', component: ResultsScreen, props: { results: sampleResults([]) } },
    { name: 'Typical, one ikigai card', component: ResultsScreen, props: { results: typical } },
    { name: 'No ikigai card yet', component: ResultsScreen,
      props: { results: sampleResults([{ text: 'Cooking for other people', circles: ['love', 'good'] }, { text: 'Solving a tricky puzzle', circles: ['love', 'good'] }, { text: 'Fixing what is broken', circles: ['good', 'paid'] }, { text: 'Long walks', circles: ['love'] }]) } },
    { name: 'One circle each', component: ResultsScreen,
      props: { results: sampleResults([{ text: 'Long walks', circles: ['love'] }, { text: 'Spreadsheets', circles: ['paid'] }]) } },
    { name: 'Full: every region, long texts', component: ResultsScreen,
      props: { results: sampleResults(everyRegion.flatMap((circles) => [1, 2, 3].map((n) => ({ text: `Supercalifragilisticexpialidocious and other very long words, card ${n} of ${circles.length}`, circles })))) } },
  ],
};
