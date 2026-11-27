// The 6 friend prompts (IKI-3-R1), each about one circle. Used by the friend round (IKI-7).
export const friendPrompts: readonly { circle: 'love' | 'good' | 'needs' | 'paid'; text: string }[] = [
  { circle: 'good', text: 'What are they better at than they realise?' },
  { circle: 'good', text: 'What do you go to them for help with?' },
  { circle: 'love', text: 'When have you seen them happiest?' },
  { circle: 'love', text: 'What do they talk about with the most energy?' },
  { circle: 'needs', text: 'Who is better off because of them?' },
  { circle: 'paid', text: 'What would you pay them to do?' },
];
