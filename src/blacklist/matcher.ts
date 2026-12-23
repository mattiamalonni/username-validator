import { toLatin } from '../lookalikes.ts';
import embedded from './embedded.json' with { type: 'json' };

/** Returns the blacklisted word found in a username. */
export type Matcher = (username: string) => string | undefined;

export interface MatcherOptions {
  blacklist: readonly string[];
  allowlist: readonly string[];
  match: 'word' | 'substring';
}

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

/** Finds a word, also joining adjacent ones so that "ad_min" is read as "admin". */
function findWord(tokens: readonly string[], words: ReadonlySet<string>): string | undefined {
  for (let start = 0; start < tokens.length; start++) {
    let word = '';
    for (let end = start; end < tokens.length; end++) {
      word += tokens[end]!;
      // "admin123" is still "admin"
      for (const candidate of [word, word.replace(/^\d+|\d+$/g, '')]) {
        if (words.has(candidate)) return candidate;
        const lookalike = readLookalikes(candidate).find((value) => words.has(value));
        if (lookalike) return lookalike;
      }
    }
  }
  return undefined;
}

const normalizeTerms = (terms: readonly string[]): string[] =>
  terms.map((term) => term.toLowerCase()).filter(Boolean);

/** Longest first, so that a word cannot hide a longer one that contains it. */
const byLength = (a: string, b: string) => b.length - a.length;

/** Creates a function that removes the allowed words from a text. */
function createRemover(allowlist: string[]): (text: string) => string {
  if (allowlist.length === 0) return (text) => text;
  allowlist.sort(byLength);
  // The space prevents what is around the word from joining into another one
  return (text) => allowlist.reduce((result, word) => result.replaceAll(word, ' '), text);
}

function createSubstringMatcher(blacklist: string[], allowlist: string[]): Matcher {
  const removeAllowed = createRemover(allowlist);

  return (username) => {
    const value = removeAllowed(username.toLowerCase());
    const latin = toLatin(value);
    return blacklist.find((term) => value.includes(term) || latin.includes(term));
  };
}

function createWordMatcher(blacklist: string[], allowlist: string[]): Matcher {
  const words = new Set<string>();
  const numbers = new Set<string>();
  const anywhere: string[] = [];
  const symbols: string[] = [];

  for (const entry of blacklist) {
    const term = entry.replace(SEPARATORS, '');
    if (term === '') continue;

    if (/^\d+$/.test(term)) {
      numbers.add(term); // "404" is reserved, "john404" is not
    } else if (WORD.test(term)) {
      words.add(term);
      if (EMBEDDED_WORDS.has(term)) anywhere.push(term);
    } else {
      symbols.push(entry); // symbols and emojis have no word boundaries
    }
  }

  const removeAllowed = createRemover(allowlist.map((word) => word.replace(SEPARATORS, '')));

  const find = (username: string): string | undefined => {
    const value = username.toLowerCase();
    const compact = value.replace(SEPARATORS, '');
    if (numbers.has(compact)) return compact;

    const symbol = symbols.find((term) => value.includes(term));
    if (symbol) return symbol;

    for (const text of [compact, ...readLookalikes(compact)].map(removeAllowed)) {
      const term = anywhere.find((word) => text.includes(word));
      if (term) return term;
    }

    return findWord(split(value), words) ?? findWord(splitCamelCase(username), words);
  };

  return (username) => {
    const latin = toLatin(username);
    return find(username) ?? (latin === username ? undefined : find(latin));
  };
}

export function createMatcher({ blacklist, allowlist, match }: MatcherOptions): Matcher {
  const allowed = normalizeTerms(allowlist);
  const ignored = new Set(allowed);
  const terms = normalizeTerms(blacklist).filter((term) => !ignored.has(term));

  return match === 'substring'
    ? createSubstringMatcher(terms, allowed)
    : createWordMatcher(terms, allowed);
}
