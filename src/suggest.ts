import { getLookalikeKey } from './lookalikes.ts';
import { transliterate } from './transliterate.ts';
import type { UsernameValidator } from './validator.ts';

export type SuggestOptions = {
  /** How many usernames to return, 5 by default. */
  count?: number;
  /** Usernames to leave out, such as the ones already in use. */
  exclude?: Iterable<string>;
  /** Returns a number from 0 to 1, `Math.random` by default. */
  random?: () => number;
};

export type SuggestAvailableOptions = SuggestOptions & {
  /**
   * Receives some usernames and returns the ones already in use, such as the ones that a query
   * finds. It can run a few times, if too many are.
   */
  findTaken: (usernames: string[]) => Iterable<string> | Promise<Iterable<string>>;
};

const MAX_ATTEMPTS = 100;
const MAX_ROUNDS = 5;

const unique = (values: string[]): string[] => [...new Set(values)];

/** Reads the words of a name or an email address: "Renée O'Neil" is ["renée", "oneil"]. */
const getWords = (input: string): string[] =>
  input
    .replace(/@.*$/s, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

const getInitial = (word: string): string => [...word][0]!;

/** Joins words in the ways people usually do: johnsmith, john_smith, jsmith, johns. */
function combine(words: string[], separators: string[]): string[] {
  const [first, ...others] = words;
  if (first === undefined) return [];
  const last = others.at(-1);
  if (last === undefined) return [first];

  return unique([
    ...['', ...separators].map((separator) => words.join(separator)),
    ...['', ...separators].map((separator) => first + separator + last),
    getInitial(first) + last,
    first + getInitial(last),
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

  const words = getWords(input);
  const names = [
    ...(allowedCharacters.includes('unicodeLetters') ? combine(words, separators) : []),
    ...combine(words.map(transliterate).filter(Boolean), separators),
  ].map((name) => (canUseNumbers ? name : name.replace(/\d+/g, '')));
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

export async function createAvailableSuggestions(
  input: string,
  validator: UsernameValidator,
  { findTaken, count = 5, exclude = [], random }: SuggestAvailableOptions,
): Promise<string[]> {
  const excluded = [...exclude];
  const available: string[] = [];

  for (let round = 0; round < MAX_ROUNDS && available.length < count; round++) {
    const candidates = createSuggestions(input, validator, {
      // Many more, so that one query is usually enough
      count: (count - available.length) * 2 + 5,
      exclude: excluded,
      ...(random && { random }),
    });
    if (candidates.length === 0) break;

    // oxlint-disable-next-line no-await-in-loop -- each round depends on the previous one
    const taken = new Set([...(await findTaken([...candidates]))].map(getLookalikeKey));
    available.push(...candidates.filter((name) => !taken.has(getLookalikeKey(name))));
    excluded.push(...candidates);
  }

  return available.slice(0, count);
}
