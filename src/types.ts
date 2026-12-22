export type UsernameValidatorOptions = {
  minLength?: number;
  maxLength?: number;
  trim?: boolean;
  lowercase?: boolean;
  uppercase?: boolean;
  blacklist?: string[];
  /**
   * - `word`: reject blacklisted terms only when they stand as a word ("admin_john", not "badminton")
   * - `substring`: reject blacklisted terms anywhere in the username
   */
  blacklistMatch?: "word" | "substring";
  allowedCharacters?: Array<"letters" | "numbers" | "underscores" | "dashes" | "dots" | "spaces" | "emojis">;
};

export type ValidationError = {
  code: "minLength" | "maxLength" | "blacklist" | "invalid";
  message: string;
};

export type ValidationPayload = {
  username: string;
  normalized: string;
  isValid: boolean;
  errors: ValidationError[];
};
