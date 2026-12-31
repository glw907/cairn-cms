// cairn-cms: the answers of a `cairn new` run as its flags, for the tests of the modes that never ask.

const ANSWERS = {
  name: 'Tern notes',
  kind: 'blog',
  theme: 'survey',
  address: 'notes.example.org',
  email: 'sam@example.org',
  ai: 'decline',
};

/** Lists every answer as flags, with some changed, or left out by an `undefined`. */
export function answerFlags(changes: Partial<Record<keyof typeof ANSWERS, string | undefined>> = {}): string[] {
  return Object.entries({ ...ANSWERS, ...changes }).flatMap(([flag, value]) => (value === undefined ? [] : [`--${flag}=${value}`]));
}
