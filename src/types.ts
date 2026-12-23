export type AllowedCharacters =
  | 'letters'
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
  allowedCharacters?: readonly AllowedCharacters[];
  /**
   * Reject usernames that start or end with a separator (underscore, dash, dot or space) or that
   * have two of them in a row, such as "_john" and "john..smith".
   */
  strictSeparators?: boolean;
};

export type ValidationError = {
  code: 'minLength' | 'maxLength' | 'blacklist' | 'invalid' | 'separators';
  message: string;
};

export type ValidationPayload = {
  username: string;
  normalized: string;
  isValid: boolean;
  errors: ValidationError[];
};
