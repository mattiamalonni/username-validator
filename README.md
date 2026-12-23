# Username Validator

[![npm](https://img.shields.io/npm/v/username-validator)](https://www.npmjs.com/package/username-validator)
[![CI](https://github.com/mattiamalonni/username-validator/actions/workflows/ci.yml/badge.svg)](https://github.com/mattiamalonni/username-validator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/username-validator)](LICENSE)

A robust TypeScript library for validating usernames with customizable rules, blacklist, and profanity filtering.

## Features

- Length, characters, separators and reserved words
- Finds profanity and reserved words even when disguised, as in `adm1n`, without rejecting names such as `cassandra`
- [Suggests](#suggestions) valid usernames
- [Prevents impersonation](#impersonation) with usernames that look the same
- Works with every library that supports [Standard Schema](#standard-schema)
- Custom and translated messages
- No dependencies

## Installation

```bash
npm install username-validator
```

## Usage

```typescript
import { UsernameValidator, validate } from 'username-validator';

const validator = new UsernameValidator();
const result = validator.validate('yourUsername');

if (result.isValid) {
  // Username is valid
} else {
  // Handle errors
  console.log(result.errors);
}
```

Create the validator once and reuse it: its options are prepared only when you create it.

For a single check, use the `validate` function:

```typescript
import { validate } from 'username-validator';

// Uses default configuration
const result = validate('yourUsername');

// You can override defaults by passing a second argument
const customResult = validate('yourUsername', { minLength: 8, maxLength: 30 });
```

## Options

You can customize the validator by passing options to the constructor:

| Option              | Default                                           | Description                                                                                                     |
| ------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `minLength`         | `6`                                               | Minimum length                                                                                                  |
| `maxLength`         | `20`                                              | Maximum length                                                                                                  |
| `allowedCharacters` | `["letters", "numbers", "underscores", "dashes"]` | See [Characters](#characters)                                                                                   |
| `strictSeparators`  | `false`                                           | Reject separators at the start, at the end or in a row, as in `_john` and `john..smith`                         |
| `requireLetter`     | `false`                                           | Reject usernames without any letter, such as `123456`. With `"first"`, the ones that do not start with a letter |
| `singleAlphabet`    | `false`                                           | Reject usernames that mix alphabets, such as `pаypal` with a Cyrillic `а`                                       |
| `blacklist`         | Reserved names and profanity                      | Words to reject, see [Blacklist](#blacklist)                                                                    |
| `blacklistMatch`    | `"word"`                                          | `"substring"` rejects those words anywhere in the username                                                      |
| `allowlist`         | `[]`                                              | Words that the blacklist must not reject                                                                        |
| `messages`          | English                                           | See [Messages](#messages)                                                                                       |
| `trim`              | `true`                                            | Remove the spaces around the username                                                                           |
| `lowercase`         | `false`                                           | Convert the username to lowercase                                                                               |
| `uppercase`         | `false`                                           | Convert the username to uppercase                                                                               |

### Characters

`allowedCharacters` accepts `letters` (from A to Z), `unicodeLetters` (of every alphabet, such as `è`, `ж` and `名`), `numbers`, `underscores`, `dashes`, `dots`, `spaces` and `emojis`.

With `unicodeLetters`, also use `singleAlphabet` and [`getLookalikeKey`](#impersonation): different letters can look the same. Save the `username` of the result, and not the original one, because the same accent can be written in two ways.

### Messages

Each message is a text or a function, by error code:

```typescript
const validator = new UsernameValidator({
  messages: {
    minLength: ({ minLength }) => `Usa almeno ${minLength} caratteri.`,
    blacklist: ({ match }) => `Non puoi usare "${match}".`,
    invalid: 'Usa solo lettere, numeri, trattini e underscore.',
  },
});
```

## Blacklist

By default a blacklisted term is rejected only when it stands as a word:

| Username                                        | Result                                             |
| ----------------------------------------------- | -------------------------------------------------- |
| `admin123`, `john_admin`, `johnAdmin`, `ad_min` | Rejected                                           |
| `badminton`, `classic`, `cassandra`             | Accepted                                           |
| `xxfuckyouxx`                                   | Rejected, unambiguous profanity matches everywhere |

Digits, accents and letters of other alphabets are read as the letters they look like, so `adm1n` and `àdmin` are rejected like `admin`.

Set `blacklistMatch: "substring"` to reject blacklisted terms anywhere in the username. This was the only behavior before version 2, and it also rejects names such as `cassandra`.

To add your own words to the built-in list:

```typescript
import { defaultBlacklist, validate } from 'username-validator';

validate('acme_support', { blacklist: [...defaultBlacklist, 'acme'] });
```

To accept some of the built-in words, or a name that contains one, use `allowlist`:

```typescript
validate('support_john', { allowlist: ['support'] });
```

The built-in profanity list is English only and comes from [badwords-list](https://github.com/web-mech/badwords-list) (MIT).

## Suggestions

`suggest` proposes usernames that follow your rules, from a name, an email address or a rejected username:

```typescript
validator.suggest('John Smith');
// ['johnsmith', 'john_smith', 'john-smith', 'jsmith', 'johnsmith42']

validator.suggest('john.smith@example.com', { count: 3, exclude: ['johnsmith'] });
// ['jsmith', 'johnsmith42', 'john_smith87'], because john_smith looks like johnsmith
```

The numbers are random. Latin, Cyrillic and Greek names are transliterated: "Søren" gives `soren` and "Иван" gives `ivan`.

`suggestAvailable` proposes only the ones that nobody uses. `findTaken` receives a list of usernames and returns the ones already in use, so one query is usually enough:

```typescript
await validator.suggestAvailable('John Smith', {
  findTaken: async (usernames) => {
    const users = await db.user.findMany({ where: { username: { in: usernames } } });
    return users.map(({ username }) => username);
  },
});
```

The list is empty when there is nothing to start from, as in `admin`. It is also empty for names in other alphabets, such as Chinese, unless you allow `unicodeLetters`.

## Impersonation

`paul_smith`, `PaulSmith` and `pau1.smith` are different usernames, but people can mistake one for another. `getLookalikeKey` returns the same key for all of them:

```typescript
import { getLookalikeKey } from 'username-validator';

getLookalikeKey('paul_smith') === getLookalikeKey('Pau1.Smith'); // true
```

Save the key next to the username, in a column with a unique index, and the database will refuse the second one. Do not show it to users.

## Standard Schema

A `UsernameValidator` is also a [Standard Schema](https://standardschema.dev), so you can pass it to the libraries that support it, such as TanStack Form and tRPC:

```typescript
const username = new UsernameValidator({ lowercase: true });

t.procedure.input(username).mutation(({ input }) => createUser(input));
```

## Validation Result

The `validate` method returns an object with the following properties:

- `username`: The username that was validated (after any configured transformations like trimming or case conversion).
- `normalized`: The username in lowercase with only the letters from A to Z and numbers. To detect similar usernames, prefer [`getLookalikeKey`](#impersonation).
- `isValid`: A boolean indicating whether the username passed all validation checks.
- `errors`: An array with a `code` and a `message` for each problem. The codes are `minLength`, `maxLength`, `blacklist`, `invalid`, `separators`, `letter`, `firstLetter` and `alphabet`. The `blacklist` errors also have the word that was found, in `match`.

If the username is valid, `errors` will be an empty array and `isValid` will be `true`. If invalid, `errors` will contain one or more error objects, and `isValid` will be `false`.

Example result for an invalid username:

```json
{
  "username": "meh",
  "normalized": "meh",
  "isValid": false,
  "errors": [{ "code": "minLength", "message": "Username must be at least 6 characters long." }]
}
```

Example result for a valid username:

```json
{
  "username": "john_smith",
  "normalized": "johnsmith",
  "isValid": true,
  "errors": []
}
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

[MIT](LICENSE)
