// The screens the game will have, and which of them the gallery can show (IKI-51-R10).
// A screen named here with no gallery entry fails a unit test, and so the build (IKI-51-R13).

export interface PlannedScreen {
  /** Used in the gallery address. */
  id: string;
  title: string;
  group: 'Solo' | 'Multiplayer';
  /** The tickets that specify it. */
  tickets: string[];
  /** The delivery slice of IKI-51 that builds it. */
  slice: number;
}

export interface GalleryEntry {
  /** False while the screen is a placeholder. */
  built: boolean;
}

export const plannedScreens: PlannedScreen[] = [
  { id: 'start', title: 'Start screen', group: 'Solo', tickets: ['IKI-2'], slice: 1 },
  { id: 'sorting', title: 'Sorting a card into circles', group: 'Solo', tickets: ['IKI-3', 'IKI-4', 'IKI-8'], slice: 1 },
  { id: 'results', title: 'Results diagram and summary', group: 'Solo', tickets: ['IKI-9', 'IKI-10'], slice: 2 },
  { id: 'prompt-card', title: 'Prompt card and own card', group: 'Solo', tickets: ['IKI-5'], slice: 3 },
  { id: 'finish-early', title: 'Undo and finish early', group: 'Solo', tickets: ['IKI-6'], slice: 3 },
  { id: 'friend-handover', title: 'Friend round: hand over', group: 'Solo', tickets: ['IKI-7'], slice: 3 },
  { id: 'friend-answers', title: 'Friend round: answers', group: 'Solo', tickets: ['IKI-7'], slice: 3 },
  { id: 'friend-review', title: 'Friend round: review', group: 'Solo', tickets: ['IKI-7'], slice: 3 },
  { id: 'create-join', title: 'Create or join a room', group: 'Multiplayer', tickets: ['IKI-17'], slice: 4 },
  { id: 'lobby', title: 'Lobby', group: 'Multiplayer', tickets: ['IKI-18'], slice: 4 },
  { id: 'writing', title: 'Writing round', group: 'Multiplayer', tickets: ['IKI-19'], slice: 4 },
  { id: 'building', title: 'Building round', group: 'Multiplayer', tickets: ['IKI-20'], slice: 4 },
  { id: 'voting', title: 'Voting round', group: 'Multiplayer', tickets: ['IKI-21'], slice: 4 },
  { id: 'reveal', title: 'Reveal', group: 'Multiplayer', tickets: ['IKI-23'], slice: 4 },
  { id: 'scores', title: 'Scores', group: 'Multiplayer', tickets: ['IKI-22'], slice: 4 },
];

/** The screens built so far. The rest show as placeholders. */
export const builtScreens: readonly string[] = ['start', 'sorting', 'results', 'prompt-card', 'finish-early', 'friend-handover', 'friend-answers', 'friend-review',
  'create-join', 'lobby', 'writing', 'building', 'voting', 'reveal', 'scores'];

export const galleryEntries: Record<string, GalleryEntry> = Object.fromEntries(
  plannedScreens.map((s) => [s.id, { built: builtScreens.includes(s.id) }]));

/** The shared components shown on the style guide page (IKI-53-R15), by file name. */
export const sharedComponentEntries: string[] = ['AppButton', 'CardKindIcon', 'CardList', 'CircleBadge', 'CircleToggles', 'CountdownTimer', 'DemoMarker', 'GameCard', 'IkigaiDiagram', 'RegionDots'];

/** Planned screens that have no gallery entry. */
export function missingEntries(planned: PlannedScreen[], entries: Record<string, GalleryEntry>): string[] {
  return planned.map((s) => s.id).filter((id) => !(id in entries));
}

/** Gallery entries for which no screen is planned. */
export function unplannedEntries(planned: PlannedScreen[], entries: Record<string, GalleryEntry>): string[] {
  return Object.keys(entries).filter((id) => !planned.some((s) => s.id === id));
}
