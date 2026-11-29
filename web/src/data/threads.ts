// The thread of each ready-made deck card (IKI-62-R25): what it has in common with other cards. A thread is never
// shown on a card. The voyage uses it only for what the game notices (IKI-62-R26 to IKI-62-R28).
// It is not a theme: Theme is the term of IKI-55 for a pool of cards the player may choose.
export const threads = Object.freeze(['making', 'caring', 'teaching', 'leading', 'thinking', 'telling', 'outdoors', 'organising'] as const);

/** One of the eight threads. */
export type Thread = (typeof threads)[number];

export const cardThreads: Readonly<Record<string, Thread>> = Object.freeze({
  'Making things with my hands': 'making',
  'Fixing what is broken': 'making',
  'Building software or websites': 'making',
  'Building or repairing homes': 'making',
  'Working with tools and machines': 'making',
  'Cooking for other people': 'making',

  'Listening when someone needs to talk': 'caring',
  'Caring for children': 'caring',
  'Caring for older people': 'caring',
  'Helping people stay healthy': 'caring',
  'Helping people through hard times': 'caring',

  'Teaching someone a skill': 'teaching',
  'Explaining complicated ideas simply': 'teaching',
  'Coaching someone to improve': 'teaching',

  'Starting something from nothing': 'leading',
  'Leading a team': 'leading',
  'Standing up for fairness': 'leading',
  'Selling something I believe in': 'leading',
  'Negotiating a fair deal': 'leading',
  'Speaking in front of a group': 'leading',

  'Solving a tricky puzzle': 'thinking',
  'Working with numbers': 'thinking',
  'Learning a new language': 'thinking',
  'Researching until I find the answer': 'thinking',
  'Spotting details others miss': 'thinking',
  'Improving how something works': 'thinking',

  'Writing something people read': 'telling',
  'Making music': 'telling',
  'Drawing, painting or design': 'telling',
  'Making people laugh': 'telling',
  'Telling stories': 'telling',
  'Taking photos or making films': 'telling',
  'Sharing my culture or history': 'telling',

  'Growing plants or food': 'outdoors',
  'Looking after animals': 'outdoors',
  'Being outdoors and active': 'outdoors',
  'Protecting nature': 'outdoors',
  'Playing or coaching sport': 'outdoors',

  'Organising a messy situation': 'organising',
  'Bringing people together': 'organising',
  'Planning trips and events': 'organising',
  'Running a household or budget': 'organising',
  'Keeping things running behind the scenes': 'organising',
  'Welcoming newcomers': 'organising',
  'Volunteering in my community': 'organising',
});
