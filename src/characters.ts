import type { AllowedCharacters } from './types.ts';

const CHARACTERS: Record<Exclude<AllowedCharacters, 'emojis'>, string> = {
  letters: 'a-zA-Z',
  unicodeLetters: '\\p{L}\\p{M}',
  numbers: '0-9',
  underscores: '_',
  dashes: '\\-',
  dots: '.',
  spaces: ' ',
};

/** A whole emoji: skin tones, joined sequences (such as families) and flags included. */
const EMOJI_PART = '\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?';
const EMOJI = `${EMOJI_PART}(?:\\u200D${EMOJI_PART})*|\\p{Regional_Indicator}{2}`;

/** Creates a regular expression that matches usernames made only of the allowed characters. */
export function createCharactersRegExp(allowed: readonly AllowedCharacters[]): RegExp {
  const characters = allowed.map((name) => (name === 'emojis' ? '' : CHARACTERS[name])).join('');

  const alternatives = [
    ...(characters ? [`[${characters}]`] : []),
    ...(allowed.includes('emojis') ? [EMOJI] : []),
  ];
  return new RegExp(alternatives.length > 0 ? `^(?:${alternatives.join('|')})+$` : '^$', 'u');
}
