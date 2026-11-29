// The introduction questions as the demo stand-in asks them, and what the simulated players answer (IKI-57,
// IKI-51-R6). A room on a server is sent its questions by the server; this copy is for demo mode only.
import type { QuestionDto } from '@/domain/match/contract';

export const sampleQuestions: readonly QuestionDto[] = [
  { questionId: 'bio-1', kind: 'biographical', text: 'What do you do for work, or what did you study?' },
  { questionId: 'bio-2', kind: 'biographical', text: 'What did you love doing when you were ten?' },
  { questionId: 'bio-3', kind: 'biographical', text: 'Where did you grow up, and where do you live now?' },
  { questionId: 'bio-4', kind: 'biographical', text: 'What does a free Saturday look like for you?' },
  { questionId: 'bio-5', kind: 'biographical', text: 'What is a skill you taught yourself?' },
  { questionId: 'bio-6', kind: 'biographical', text: 'What was your first job?' },
  { questionId: 'bio-7', kind: 'biographical', text: 'What have you made or done that you are proud of?' },
  { questionId: 'bio-8', kind: 'biographical', text: 'What would you study if you had a free year?' },
  { questionId: 'people-1', kind: 'interpersonal', text: 'What do friends come to you for?' },
  { questionId: 'people-2', kind: 'interpersonal', text: 'What do people thank you for?' },
  { questionId: 'people-3', kind: 'interpersonal', text: 'In a group, do you lead, plan, listen or make people laugh?' },
  { questionId: 'people-4', kind: 'interpersonal', text: 'What compliment do you hear most often?' },
  { questionId: 'people-5', kind: 'interpersonal', text: 'What would you gladly help a stranger with?' },
  { questionId: 'people-6', kind: 'interpersonal', text: 'What could you talk about for an hour?' },
  { questionId: 'people-7', kind: 'interpersonal', text: 'What do you wish more people cared about?' },
  { questionId: 'people-8', kind: 'interpersonal', text: 'Who do you most like to spend time with: children, older people, animals, a team, or nobody for a while?' },
];

export const sampleAnswers: Readonly<Record<string, readonly string[]>> = {
  'bio-1': ['I teach maths to teenagers', 'Nursing, mostly night shifts', 'I studied geography and now drive a van'],
  'bio-2': ['Building dens in the woods', 'Drawing maps of made-up islands', 'Taking radios apart'],
  'bio-3': ['A small town by the sea; now a flat in the city', 'Three countries before I was twelve', 'Same street my whole life'],
  'bio-4': ['Market, long lunch, a nap', 'On my bike before anyone is up', 'Fixing something that was not broken'],
  'bio-5': ['Bread, after many bricks', 'Enough guitar for a campfire', 'Spreadsheets that do my chores'],
  'bio-6': ['Washing up in a chip shop', 'A paper round in the rain', 'Selling shoes on Saturdays'],
  'bio-7': ['A shed that is still standing', 'I ran a marathon, slowly', 'Raising two kind children'],
  'bio-8': ['Marine biology', 'Furniture making', 'Italian, in Italy'],
  'people-1': ['Advice they then ignore', 'A lift to the airport', 'Help with a difficult letter'],
  'people-2': ['Remembering their birthday', 'Listening without fixing', 'Bringing food'],
  'people-3': ['I plan, and bring the snacks', 'I make people laugh', 'I listen, then say one thing'],
  'people-4': ['That I am calm', 'That I explain things well', 'That I am on time'],
  'people-5': ['Directions, and I walk them there', 'Carrying a pram up the stairs', 'A flat tyre'],
  'people-6': ['Trains', 'Why bread rises', 'The best way to load a dishwasher'],
  'people-7': ['Their neighbours', 'Rivers', 'Sleep'],
  'people-8': ['A team with a deadline', 'Older people with stories', 'Dogs, then nobody for a while'],
};
