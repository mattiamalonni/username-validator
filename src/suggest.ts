import { getLookalikeKey, toLatin } from './lookalikes.ts';
import type { UsernameValidator } from './validator.ts';

export type SuggestOptions = {
  /** How many usernames to return, 5 by default. */
  count?: number;
  /** Usernames to leave out, such as the ones already in use. */
  exclude?: Iterable<string>;
  /** Returns a number from 0 to 1, `Math.random` by default. */
  random?: () => number;
};

const MAX_ATTEMPTS = 100;

const unique = (values: string[]): string[] => [...new Set(values)];

/** Reads the words of a name or an email address: "Renée O'Neil" is ["renee", "oneil"]. */
const getWords = (input: string): string[] =>
  toLatin(input.replace(/@.*$/s, ''))
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Joins words in the ways people usually do: johnsmith, john_smith, jsmith, johns. */
function combine(words: string[], separators: string[]): string[] {
  const [first, ...others] = words;
  if (first === undefined) return [];
  const last = others.at(-1);
  if (last === undefined) return [first];

  return unique([
    ...['', ...separators].map((separator) => words.join(separator)),
    ...['', ...separators].map((separator) => first + separator + last),
    first[0]! + last,
    first + last[0]!,
    first,
    last,
  ]);
}

export function createSuggestions(
  input: string,
  validator: UsernameValidator,
  { count = 5, exclude = [], random = Math.random }: SuggestOptions,
): string[] {
  const { allowedCharacters, maxLength } = validator.options;
  const separators = [
    ...(allowedCharacters.includes('underscores') ? ['_'] : []),
    ...(allowedCharacters.includes('dots') ? ['.'] : []),
    ...(allowedCharacters.includes('dashes') ? ['-'] : []),
  ];
  const canUseNumbers = allowedCharacters.includes('numbers');

  const names = combine(getWords(input), separators).map((name) =>
    canUseNumbers ? name : name.replace(/\d+/g, ''),
  );
  const bases = unique(names.filter(Boolean));
  const excluded = new Set([...exclude].map(getLookalikeKey));
  const suggestions = new Set<string>();

  const add = (candidate: string) => {
    const { isValid, username } = validator.validate(candidate);
    if (!isValid || suggestions.size >= count) return;
    if (!excluded.has(getLookalikeKey(username))) suggestions.add(username);
  };

  bases.forEach(add);

  if (!canUseNumbers || bases.length === 0) return [...suggestions];

  // Then add numbers, with more digits after each attempt so that free ones are easier to find
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    if (suggestions.size >= count) break;
    const digits = 2 + Math.min(Math.floor(i / 10), 4);
    const number = String(Math.floor(random() * 10 ** digits)).padStart(digits, '0');
    const base = bases[i % bases.length]!;
    add(base.slice(0, Math.max(maxLength - digits, 1)).replace(/[._-]+$/, '') + number);
  }

  return [...suggestions];
}
