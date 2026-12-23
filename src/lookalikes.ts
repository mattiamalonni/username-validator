/** Letters that look like a plain Latin one, already in lowercase. */
const HOMOGLYPHS: Record<string, string> = Object.fromEntries(
  [
    ['a', 'аɑα'],
    ['b', 'ь'],
    ['c', 'сϲ'],
    ['d', 'ԁ'],
    ['e', 'еє'],
    ['g', 'ɡ'],
    ['h', 'һ'],
    ['i', 'іıι'],
    ['j', 'ј'],
    ['k', 'кκ'],
    ['l', 'ӏ'],
    ['m', 'м'],
    ['n', 'ո'],
    ['o', 'оοօ'],
    ['p', 'рρ'],
    ['q', 'ԛ'],
    ['s', 'ѕ'],
    ['t', 'тτ'],
    ['u', 'υս'],
    ['v', 'νѵ'],
    ['w', 'ԝ'],
    ['x', 'хχ'],
    ['y', 'уү'],
    // Latin letters with a stroke, which Unicode does not split as it does with accents
    ['d', 'đ'],
    ['h', 'ħ'],
    ['l', 'ł'],
    ['o', 'ø'],
    ['t', 'ŧ'],
  ].flatMap(([latin, others]) => [...others!].map((letter) => [letter, latin!])),
);

const ASCII = /^[\0-\x7F]*$/;

/**
 * Replaces the letters that look like a plain Latin one: "àdmin", "ａｄｍｉｎ" and "аdmin", which
 * starts with a Cyrillic letter, all become "admin". It keeps the case.
 */
export function toLatin(text: string): string {
  if (ASCII.test(text)) return text;

  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\0-\x7F]/gu, (letter) => {
      const lower = letter.toLowerCase();
      const latin = HOMOGLYPHS[lower];
      if (latin === undefined) return letter;
      return letter === lower ? latin : latin.toUpperCase();
    });
}

/**
 * Returns a key that is the same for the usernames that people could mistake for one another, such
 * as "paul_smith", "PaulSmith" and "pau1.smith". Store it with a unique index to prevent users from
 * passing themselves off as others. Do not show it: it is not a username.
 */
export function getLookalikeKey(username: string): string {
  return toLatin(username)
    .toLowerCase()
    .replace(/[\s._-]+/g, '')
    .replaceAll('0', 'o')
    .replace(/[1i|]/g, 'l');
}
