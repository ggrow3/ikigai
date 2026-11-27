// The 16 prompt cards, four for each circle (IKI-3-R1). A prompt is a question whose answer becomes a card.
export const prompts: Readonly<Record<'love' | 'good' | 'needs' | 'paid', readonly string[]>> = {
  love: [
    'What do you lose track of time doing?',
    'What did you love doing as a child that you still miss?',
    'What would you do on a free day with no obligations?',
    'What topic could you talk about for hours?',
  ],
  good: [
    'What do people ask you for help with?',
    'What comes easily to you that others find hard?',
    'What skill have you worked hardest to build?',
    'What are you quietly proud of doing well?',
  ],
  needs: [
    'What problem near you do you wish someone would fix?',
    'Who do you most want to help?',
    'What would make your neighbourhood better?',
    'What change in the world would you like to be part of?',
  ],
  paid: [
    'What have you been paid for before?',
    'What skill of yours would someone hire today?',
    'What would people pay you to take off their hands?',
    'What work around you is always in demand?',
  ],
};
