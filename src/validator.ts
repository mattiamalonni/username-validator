import { createMatcher, type Matcher } from './blacklist/matcher.ts';
import profanity from './blacklist/profanity.json' with { type: 'json' };
import reserved from './blacklist/reserved.json' with { type: 'json' };
import { createCharactersRegExp } from './characters.ts';
import type { StandardSchemaV1 } from './standard-schema.ts';
import { createSuggestions, type SuggestOptions } from './suggest.ts';
import type {
  MessageContext,
  UsernameValidatorOptions,
  ValidationError,
  ValidationErrorCode,
  ValidationPayload,
} from './types.ts';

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
  allowlist: [],
  allowedCharacters: ['letters', 'numbers', 'underscores', 'dashes'],
  strictSeparators: false,
  requireLetter: false,
  messages: {},
};

const defaultMessages: Record<ValidationErrorCode, string | ((context: MessageContext) => string)> =
  {
    minLength: ({ minLength }) => `Username must be at least ${minLength} characters long.`,
    maxLength: ({ maxLength }) => `Username must be at most ${maxLength} characters long.`,
    blacklist: 'Username contains a blacklisted word.',
    invalid: 'Username contains invalid characters.',
    separators: 'Username contains misplaced separators.',
    letter: 'Username must contain at least one letter.',
  };

const LOOSE_SEPARATORS = /^[\s._-]|[\s._-]$|[\s._-]{2}/;

const removeUndefined = <T extends object>(options: T): T =>
  Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as T;

/**
 * Validates usernames. The options are prepared once, so reuse the same instance to validate many
 * usernames.
 *
 * It implements Standard Schema, so it also works where a Zod or Valibot schema does.
 */
export class UsernameValidator implements StandardSchemaV1<string, string> {
  readonly options: Readonly<Required<UsernameValidatorOptions>>;
  readonly #characters: RegExp;
  readonly #findBlacklisted: Matcher;

  constructor(options: UsernameValidatorOptions = {}) {
    this.options = { ...defaultUsernameValidatorOptions, ...removeUndefined(options) };
    const { allowedCharacters, blacklist, allowlist, blacklistMatch } = this.options;
    this.#characters = createCharactersRegExp(allowedCharacters);
    this.#findBlacklisted = createMatcher({ blacklist, allowlist, match: blacklistMatch });
  }

  /** The interface of Standard Schema, see https://standardschema.dev */
  get '~standard'(): StandardSchemaV1.Props<string, string> {
    return {
      version: 1,
      vendor: 'username-validator',
      validate: (value) => {
        if (typeof value !== 'string')
          return { issues: [{ message: 'Username must be a string.' }] };
        const { isValid, username, errors } = this.validate(value);
        return isValid ? { value: username } : { issues: errors };
      },
    };
  }

  /**
   * @param username The username to validate.
   * @param options Options that replace the ones of this instance, only for this username.
   */
  validate(username: string, options?: UsernameValidatorOptions): ValidationPayload {
    if (options) {
      return new UsernameValidator({ ...this.options, ...removeUndefined(options) }).validate(
        username,
      );
    }

    const { trim, lowercase, uppercase, minLength, maxLength } = this.options;
    const original = trim ? username.trim() : username;

    let value = original;
    if (lowercase) value = value.toLowerCase();
    if (uppercase) value = value.toUpperCase();

    const errors: ValidationError[] = [];
    const addError = (code: ValidationErrorCode, details: { match?: string } = {}) => {
      const message = this.options.messages[code] ?? defaultMessages[code];
      const context = { username: value, minLength, maxLength, ...details };
      errors.push({
        code,
        message: typeof message === 'function' ? message(context) : message,
        ...details,
      });
    };

    if (value.length < minLength) addError('minLength');
    if (value.length > maxLength) addError('maxLength');

    // Uses the original case, because "johnAdmin" has word boundaries and "johnadmin" does not
    const match = this.#findBlacklisted(original);
    if (match !== undefined) addError('blacklist', { match });

    if (!this.#characters.test(value)) addError('invalid');
    if (this.options.strictSeparators && LOOSE_SEPARATORS.test(value)) addError('separators');
    if (this.options.requireLetter && !/\p{L}/u.test(value)) addError('letter');

    return {
      username: value,
      normalized: username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase(),
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Suggests valid usernames from a name, an email address or a rejected username.
   *
   * @param input Where to take the words from, such as "John Smith".
   */
  suggest(input: string, options: SuggestOptions = {}): string[] {
    return createSuggestions(input, this, options);
  }
}

let defaultValidator: UsernameValidator | undefined;

const getDefaultValidator = (): UsernameValidator => (defaultValidator ??= new UsernameValidator());

/** Validates a username with the default options, or with the given ones. */
export function validate(username: string, options?: UsernameValidatorOptions): ValidationPayload {
  return options
    ? new UsernameValidator(options).validate(username)
    : getDefaultValidator().validate(username);
}

/** Suggests usernames that are valid with the default options, or with the given ones. */
export function suggest(
  input: string,
  { count, exclude, random, ...options }: SuggestOptions & UsernameValidatorOptions = {},
): string[] {
  const validator =
    Object.keys(options).length > 0 ? new UsernameValidator(options) : getDefaultValidator();
  return validator.suggest(input, removeUndefined({ count, exclude, random }));
}
