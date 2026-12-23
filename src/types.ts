export type AllowedCharacters =
  | 'letters'
  /** Letters of every alphabet, such as "è", "ж" and "名". */
  | 'unicodeLetters'
  | 'numbers'
  | 'underscores'
  | 'dashes'
  | 'dots'
  | 'spaces'
  | 'emojis';

export type UsernameValidatorOptions = {
  minLength?: number;
  maxLength?: number;
  trim?: boolean;
  lowercase?: boolean;
  uppercase?: boolean;
  blacklist?: readonly string[];
  /**
   * - `word`: reject blacklisted terms only when they stand as a word ("admin_john", not "badminton")
   * - `substring`: reject blacklisted terms anywhere in the username
   */
  blacklistMatch?: 'word' | 'substring';
  /**
   * Words that the blacklist must not reject. Use it to remove words from the built-in list, or to
   * accept a name that contains one.
   */
  allowlist?: readonly string[];
  allowedCharacters?: readonly AllowedCharacters[];
  /**
   * Reject usernames that start or end with a separator (underscore, dash, dot or space) or that
   * have two of them in a row, such as "_john" and "john..smith".
   */
  strictSeparators?: boolean;
  /**
   * - `true`: reject usernames without any letter, such as "123456"
   * - `first`: reject usernames that do not start with a letter, such as "1john"
   */
  requireLetter?: boolean | 'first';
  /**
   * Reject usernames that mix the letters of several alphabets, such as "pаypal" with a Cyrillic
   * "а". Chinese, Japanese and Korean ones can go with the others. It is useful with
   * `unicodeLetters`.
   */
  singleAlphabet?: boolean;
  /** Replaces the messages of the errors, for example to translate them. */
  messages?: ValidationMessages;
};

/** What a message can mention. */
export type MessageContext = {
  username: string;
  minLength: number;
  maxLength: number;
  /** The blacklisted word, only for the `blacklist` error. */
  match?: string;
};

export type ValidationMessages = {
  [Code in ValidationErrorCode]?: string | ((context: MessageContext) => string);
};

export type ValidationErrorCode =
  | 'minLength'
  | 'maxLength'
  | 'blacklist'
  | 'invalid'
  | 'separators'
  | 'letter'
  | 'firstLetter'
  | 'alphabet';

export type ValidationError = {
  code: ValidationErrorCode;
  message: string;
  /** The blacklisted word that was found, only for the `blacklist` error. */
  match?: string;
};

export type ValidationPayload = {
  username: string;
  normalized: string;
  isValid: boolean;
  errors: ValidationError[];
};
