import embedded from "./embedded.json";

/** Profanity that is never part of an ordinary word or name, so it is matched anywhere in the username. */
const EMBEDDED_WORDS = new Set(embedded);

const SEPARATORS = /[\s._-]+/g;
const WORD = /^[\p{L}\p{N}]+$/u;

/** Splits "john_AdminUser42" into ["john", "admin", "user42"]. */
const tokenize = (username: string): string[] =>
  username
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Lists the words of a username, also joining adjacent ones so that "ad_min" is read as "admin". */
const getWords = (username: string): Set<string> => {
  const words = new Set<string>();

  for (const tokens of [tokenize(username), tokenize(username.toLowerCase())]) {
    for (let start = 0; start < tokens.length; start++) {
      let word = "";
      for (let end = start; end < tokens.length; end++) {
        word += tokens[end];
        words.add(word);
        words.add(word.replace(/^\d+|\d+$/g, "")); // "admin123" is still "admin"
      }
    }
  }

  return words;
};

export const matchesSubstring = (username: string, blacklist: string[]): boolean => {
  const value = username.toLowerCase();
  return blacklist.some((term) => term !== "" && value.includes(term.toLowerCase()));
};

export const matchesWord = (username: string, blacklist: string[]): boolean => {
  const value = username.toLowerCase();
  const compact = value.replace(SEPARATORS, "");
  const words = getWords(username);

  return blacklist.some((entry) => {
    const term = entry.toLowerCase().replace(SEPARATORS, "");
    if (term === "") return false;
    if (!WORD.test(term)) return value.includes(entry.toLowerCase()); // symbols and emojis have no word boundaries
    if (/^\d+$/.test(term)) return compact === term; // "404" is reserved, "john404" is not
    return words.has(term) || (EMBEDDED_WORDS.has(term) && compact.includes(term));
  });
};
