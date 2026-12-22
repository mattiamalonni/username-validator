import { UsernameValidatorOptions, ValidationError, ValidationPayload } from "./types";

import reserved from "./blacklist/reserved.json";
import profanity from "./blacklist/profanity.json";
import { matchesSubstring, matchesWord } from "./blacklist/match";

/** A whole emoji: skin tones, joined sequences (e.g. families) and flags included. */
const EMOJI_PART = "\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?";
const EMOJI = `${EMOJI_PART}(?:\\u200D${EMOJI_PART})*|\\p{Regional_Indicator}{2}`;

/** Reserved names and profanity rejected by default. */
export const defaultBlacklist = [...reserved, ...profanity];

/**
 * Default options for the UsernameValidator.
 * These can be overridden by passing a configuration object to the constructor.
 */
export const defaultUsernameValidatorOptions: Required<UsernameValidatorOptions> = {
  trim: true,
  minLength: 6,
  maxLength: 20,
  lowercase: false,
  uppercase: false,
  blacklist: defaultBlacklist,
  blacklistMatch: "word",
  allowedCharacters: ["letters", "numbers", "underscores", "dashes"],
};

/**
 * A class to validate usernames based on various criteria.
 * It checks for length, blacklisted words, and allowed characters.
 */
export class UsernameValidator {
  private trim: boolean;
  private minLength: number;
  private maxLength: number;
  private convertToLowercase: boolean;
  private convertToUppercase: boolean;
  private blacklist: string[];
  private blacklistMatch: Required<UsernameValidatorOptions>["blacklistMatch"];
  private allowedCharacters: Required<UsernameValidatorOptions>["allowedCharacters"];

  constructor(options: UsernameValidatorOptions = {}) {
    this.blacklist = options.blacklist ?? defaultUsernameValidatorOptions.blacklist;
    this.blacklistMatch = options.blacklistMatch ?? defaultUsernameValidatorOptions.blacklistMatch;
    this.minLength = options.minLength ?? defaultUsernameValidatorOptions.minLength;
    this.maxLength = options.maxLength ?? defaultUsernameValidatorOptions.maxLength;
    this.trim = options.trim ?? defaultUsernameValidatorOptions.trim;
    this.convertToLowercase = options.lowercase ?? defaultUsernameValidatorOptions.lowercase;
    this.convertToUppercase = options.uppercase ?? defaultUsernameValidatorOptions.uppercase;
    this.allowedCharacters = options.allowedCharacters ?? defaultUsernameValidatorOptions.allowedCharacters;
  }

  /**
   * Constructs a regular expression based on the allowed characters.
   * This regex is used to validate that the username only contains permitted characters.
   * @returns A RegExp object that matches allowed characters.
   */
  private getAllowedCharactersRegex(): RegExp {
    const characters = [];
    if (this.allowedCharacters.includes("letters")) characters.push("a-zA-Z");
    if (this.allowedCharacters.includes("numbers")) characters.push("0-9");
    if (this.allowedCharacters.includes("underscores")) characters.push("_");
    if (this.allowedCharacters.includes("dashes")) characters.push("\\-");
    if (this.allowedCharacters.includes("dots")) characters.push(".");
    if (this.allowedCharacters.includes("spaces")) characters.push(" ");

    const alternatives = [];
    if (characters.length) alternatives.push(`[${characters.join("")}]`);
    if (this.allowedCharacters.includes("emojis")) alternatives.push(EMOJI);
    return new RegExp(alternatives.length ? `^(?:${alternatives.join("|")})+$` : "^$", "u");
  }

  /**
   * Validates a username against the configured rules.
   * @param username The username to validate.
   * @returns An object containing the validation result and any errors.
   */
  validate(username: string, options?: UsernameValidatorOptions): ValidationPayload {
    if (options) {
      const validator = new UsernameValidator(options);
      return validator.validate(username);
    }

    const errors: ValidationError[] = [];

    // Remove all special characters except numbers and letters and convert to lowercase
    const normalized = username.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

    if (this.trim) username = username.trim();

    // Checked before any case conversion, because "johnAdmin" has word boundaries and "johnadmin" does not
    const matchesBlacklist = this.blacklistMatch === "substring" ? matchesSubstring : matchesWord;
    const isBlacklisted = matchesBlacklist(username, this.blacklist);

    if (this.convertToLowercase) username = username.toLowerCase();
    if (this.convertToUppercase) username = username.toUpperCase();

    if (username.length < this.minLength) {
      errors.push({ code: "minLength", message: `Username must be at least ${this.minLength} characters long.` });
    }
    if (username.length > this.maxLength) {
      errors.push({ code: "maxLength", message: `Username must be at most ${this.maxLength} characters long.` });
    }

    if (isBlacklisted) {
      errors.push({ code: "blacklist", message: `Username contains a blacklisted word.` });
    }

    const allowedRegex = this.getAllowedCharactersRegex();
    if (!allowedRegex.test(username)) {
      errors.push({ code: "invalid", message: `Username contains invalid characters.` });
    }

    return { username, normalized, isValid: errors.length === 0, errors };
  }
}
