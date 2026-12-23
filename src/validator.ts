import { createMatcher, type Matcher } from './blacklist/matcher.ts';
import profanity from './blacklist/profanity.json' with { type: 'json' };
import reserved from './blacklist/reserved.json' with { type: 'json' };
import { createCharactersRegExp } from './characters.ts';
import type { UsernameValidatorOptions, ValidationError, ValidationPayload } from './types.ts';

/** Reserved names and profanity rejected by default. */
export const defaultBlacklist: string[] = [...reserved, ...profanity];

export const defaultUsernameValidatorOptions: Required<UsernameValidatorOptions> = {
  trim: true,
  minLength: 6,
  maxLength: 20,
  lowercase: false,
  uppercase: false,
  blacklist: defaultBlacklist,
  blacklistMatch: 'word',
  allowedCharacters: ['letters', 'numbers', 'underscores', 'dashes'],
  strictSeparators: false,
};

const LOOSE_SEPARATORS = /^[\s._-]|[\s._-]$|[\s._-]{2}/;

const removeUndefined = <T extends object>(options: T): T =>
  Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as T;

/**
 * Validates usernames. The options are prepared once, so reuse the same instance to validate many
 * usernames.
 */
export class UsernameValidator {
  readonly #options: Required<UsernameValidatorOptions>;
  readonly #characters: RegExp;
  readonly #isBlacklisted: Matcher;

  constructor(options: UsernameValidatorOptions = {}) {
    this.#options = { ...defaultUsernameValidatorOptions, ...removeUndefined(options) };
    this.#characters = createCharactersRegExp(this.#options.allowedCharacters);
    this.#isBlacklisted = createMatcher(this.#options.blacklist, this.#options.blacklistMatch);
  }

  /**
   * @param username The username to validate.
   * @param options Options that replace the ones of this instance, only for this username.
   */
  validate(username: string, options?: UsernameValidatorOptions): ValidationPayload {
    if (options)
      return new UsernameValidator({ ...this.#options, ...removeUndefined(options) }).validate(
        username,
      );

    const { trim, lowercase, uppercase, minLength, maxLength, strictSeparators } = this.#options;
    const errors: ValidationError[] = [];

    const normalized = username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const original = trim ? username.trim() : username;

    let value = original;
    if (lowercase) value = value.toLowerCase();
    if (uppercase) value = value.toUpperCase();

    if (value.length < minLength) {
      errors.push({
        code: 'minLength',
        message: `Username must be at least ${minLength} characters long.`,
      });
    }
    if (value.length > maxLength) {
      errors.push({
        code: 'maxLength',
        message: `Username must be at most ${maxLength} characters long.`,
      });
    }
    // Uses the original case, because "johnAdmin" has word boundaries and "johnadmin" does not
    if (this.#isBlacklisted(original)) {
      errors.push({ code: 'blacklist', message: 'Username contains a blacklisted word.' });
    }
    if (!this.#characters.test(value)) {
      errors.push({ code: 'invalid', message: 'Username contains invalid characters.' });
    }
    if (strictSeparators && LOOSE_SEPARATORS.test(value)) {
      errors.push({ code: 'separators', message: 'Username contains misplaced separators.' });
    }

    return { username: value, normalized, isValid: errors.length === 0, errors };
  }
}

let defaultValidator: UsernameValidator | undefined;

/** Validates a username with the default options, or with the given ones. */
export function validate(username: string, options?: UsernameValidatorOptions): ValidationPayload {
  if (options) return new UsernameValidator(options).validate(username);
  defaultValidator ??= new UsernameValidator();
  return defaultValidator.validate(username);
}
