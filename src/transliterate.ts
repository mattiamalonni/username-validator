import { toLatin } from './lookalikes.ts';

const toMap = (pairs: string): Map<string, string> =>
  new Map(pairs.split(' ').map((pair) => [pair[0]!, pair.slice(1)]));

/** How letters are usually written with the ones from A to Z, by sound and not by shape. */
const LETTERS = new Map([
  // Latin letters that are not a plain one with an accent
  ...toMap('ßss æae œoe øo łl đd ðd þth ħh ŧt ıi ŋng əa'),
  // Cyrillic
  ...toMap('аa бb вv гg дd еe жzh зz иi йy кk лl мm нn оo пp рr сs тt уu фf хkh цts чch шsh щshch'),
  ...toMap('ъ ыy ь эe юyu яya іi їi єye ґg ўu ђdj јj љlj њnj ћc џdz ѕdz'),
  // Greek
  ...toMap('αa βv γg δd εe ζz ηi θth ιi κk λl μm νn ξx οo πp ρr σs ςs τt υy φf χch ψps ωo'),
]);

const removeAccents = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '');

/**
 * Writes a lowercase word with the letters from A to Z: "søren" is "soren" and "иван" is "ivan". It
 * leaves out the letters that it does not know.
 */
export function transliterate(word: string): string {
  // Next to Latin letters, the other ones are there for their shape, as in "pаul"
  const text = (/[a-z]/.test(word) ? toLatin(word) : word).normalize('NFC');

  return [...text.replaceAll('ου', 'ou').replaceAll('ού', 'ou')]
    .map((letter) => LETTERS.get(letter) ?? removeAccents(letter))
    .map((letter) => LETTERS.get(letter) ?? letter)
    .join('')
    .replace(/[^a-z0-9]/g, '');
}
