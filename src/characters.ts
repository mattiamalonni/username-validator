import type { AllowedCharacters } from './types.ts';

const CHARACTERS: Record<Exclude<AllowedCharacters, 'emojis' | 'unicodeLetters'>, string> = {
  letters: 'a-zA-Z',
  numbers: '0-9',
  underscores: '_',
  dashes: '\\-',
  dots: '.',
  spaces: ' ',
};

/**
 * A letter and its marks, such as vowels and tones. Some letters and marks are invisible, and a pile
 * of marks covers the text around it, so neither of them is allowed.
 */
const VISIBLE = '(?!\\p{Default_Ignorable_Code_Point})';
const UNICODE_LETTER = `${VISIBLE}\\p{L}(?:${VISIBLE}\\p{M}){0,4}`;

/** A whole emoji: skin tones, joined sequences (such as families) and flags included. */
const EMOJI_PART = '\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?';
const EMOJI = `${EMOJI_PART}(?:\\u200D${EMOJI_PART})*|\\p{Regional_Indicator}{2}`;

/** Creates a regular expression that matches usernames made only of the allowed characters. */
export function createCharactersRegExp(allowed: readonly AllowedCharacters[]): RegExp {
  const hasUnicodeLetters = allowed.includes('unicodeLetters');
  let characters = '';
  for (const name of allowed) {
    if (name === 'emojis' || name === 'unicodeLetters') continue;
    // Two ways to match the same letter would make the regular expression very slow
    if (name === 'letters' && hasUnicodeLetters) continue;
    characters += CHARACTERS[name];
  }

  const alternatives = [
    ...(characters ? [`[${characters}]`] : []),
    ...(hasUnicodeLetters ? [UNICODE_LETTER] : []),
    ...(allowed.includes('emojis') ? [EMOJI] : []),
  ];
  return new RegExp(alternatives.length > 0 ? `^(?:${alternatives.join('|')})+$` : '^$', 'u');
}

/** Alphabets with letters that look like the ones of another, or that are never mixed. */
const ALPHABETS = [
  'Latin',
  'Cyrillic',
  'Greek',
  'Armenian',
  'Georgian',
  'Cherokee',
  'Coptic',
  'Hebrew',
  'Arabic',
  'Devanagari',
  'Bengali',
  'Tamil',
  'Thai',
].map((name) => new RegExp(`\\p{Script=${name}}`, 'u'));

/** Tells whether a text has letters of more than one alphabet. */
export const mixesAlphabets = (text: string): boolean =>
  ALPHABETS.filter((alphabet) => alphabet.test(text)).length > 1;
