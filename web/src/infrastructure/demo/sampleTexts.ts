// What the simulated players are called and what they write in demo mode (IKI-51-R6). Sample data only.
import type { Circle } from '@/domain/shared/circle';

export const sampleNames: readonly string[] = ['Ana', 'Ben', 'Cy', 'Di', 'Eve', 'Flo', 'Gus'];

export const sampleTexts: Readonly<Record<Circle, readonly string[]>> = {
  love: [
    'Long walks with no plan', 'Cooking for a full table', 'Telling the same story twice', 'Board games that take all night',
    'Singing in the car', 'Old maps', 'Dogs, all of them', 'A tidy spreadsheet',
  ],
  good: [
    'Fixing everyone\'s wifi', 'Explaining hard things simply', 'Remembering birthdays', 'Parking in tight spots',
    'Calming a room down', 'Finding the cheapest train', 'Napping professionally', 'Making people laugh',
  ],
  needs: [
    'Someone who listens properly', 'More honest feedback', 'People who turn up on time', 'A patient teacher',
    'Good questions at the right moment', 'Somebody to organise the trip', 'Kindness to strangers', 'Repairing what others throw away',
  ],
  paid: [
    'Planning other people\'s holidays', 'Teaching beginners', 'Writing the awkward email', 'Running the meeting',
    'Alphabetising spices', 'Testing sofas', 'Editing wedding speeches', 'Talking to the neighbours for us',
  ],
};
