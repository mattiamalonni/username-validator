import embedded from './embedded.json' with { type: 'json' };

export type Matcher = (username: string) => boolean;

/** Profanity that is never part of an ordinary word or name, so it is matched anywhere. */
const EMBEDDED_WORDS = new Set<string>(embedded);

const SEPARATORS = /[\s._-]+/g;
const WORD = /^[\p{L}\p{N}]+$/u;
const LETTER_AND_DIGIT = /\p{L}.*\d|\d.*\p{L}/u;

const LOOKALIKES: Record<string, string> = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't' };

/** Reads digits as the letters they look like: "adm1n" is "admin" and "c001" is "cool". */
function readLookalikes(word: string): string[] {
  if (!LETTER_AND_DIGIT.test(word)) return [];
  const letters = word.replace(/[03457]/g, (digit) => LOOKALIKES[digit]!);
  return letters.includes('1')
    ? [letters.replaceAll('1', 'i'), letters.replaceAll('1', 'l')]
    : [letters];
}

const split = (text: string): string[] => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Splits "john_AdminUser42" into ["john", "admin", "user42"]. */
const splitCamelCase = (username: string): string[] =>
  split(username.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2').toLowerCase());

/** Calls back with every word, also joining adjacent ones so that "ad_min" is read as "admin". */
function someWord(tokens: readonly string[], test: (word: string) => boolean): boolean {
  for (let start = 0; start < tokens.length; start++) {
    let word = '';
    for (let end = start; end < tokens.length; end++) {
      word += tokens[end]!;
      // "admin123" is still "admin"
      const candidates = [word, word.replace(/^\d+|\d+$/g, '')];
      if (candidates.some((value) => test(value) || readLookalikes(value).some(test))) return true;
    }
  }
  return false;
}

function createSubstringMatcher(blacklist: readonly string[]): Matcher {
  const terms = blacklist.map((term) => term.toLowerCase()).filter(Boolean);

  return (username) => {
    const value = username.toLowerCase();
    return terms.some((term) => value.includes(term));
  };
}

function createWordMatcher(blacklist: readonly string[]): Matcher {
  const words = new Set<string>();
  const numbers = new Set<string>();
  const anywhere: string[] = [];
  const symbols: string[] = [];

  for (const entry of blacklist) {
    const term = entry.toLowerCase().replace(SEPARATORS, '');
    if (term === '') continue;

    if (/^\d+$/.test(term)) {
      numbers.add(term); // "404" is reserved, "john404" is not
    } else if (WORD.test(term)) {
      words.add(term);
      if (EMBEDDED_WORDS.has(term)) anywhere.push(term);
    } else {
      symbols.push(entry.toLowerCase()); // symbols and emojis have no word boundaries
    }
  }

  const isBlacklisted = (word: string) => words.has(word);

  return (username) => {
    const value = username.toLowerCase();
    const compact = value.replace(SEPARATORS, '');

    if (numbers.has(compact)) return true;
    if (symbols.some((term) => value.includes(term))) return true;
    if (
      [compact, ...readLookalikes(compact)].some((text) =>
        anywhere.some((term) => text.includes(term)),
      )
    ) {
      return true;
    }

    return (
      someWord(split(value), isBlacklisted) || someWord(splitCamelCase(username), isBlacklisted)
    );
  };
}

export const createMatcher = (blacklist: readonly string[], match: 'word' | 'substring'): Matcher =>
  match === 'substring' ? createSubstringMatcher(blacklist) : createWordMatcher(blacklist);
