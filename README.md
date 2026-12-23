# Username Validator

[![npm](https://img.shields.io/npm/v/username-validator)](https://www.npmjs.com/package/username-validator)
[![CI](https://github.com/mattiamalonni/username-validator/actions/workflows/ci.yml/badge.svg)](https://github.com/mattiamalonni/username-validator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/username-validator)](LICENSE)

A robust TypeScript library for validating usernames with customizable rules, blacklist, and profanity filtering.

## Features

- Minimum and maximum length enforcement
- Blacklist and profanity word filtering
- Allowed character sets (letters, numbers, underscores, dashes, dots, etc.)
- Customizable options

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

| Option              | Type                                                                          | Default Value                                     | Description                                                                             |
| ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `minLength`         | `number`                                                                      | `6`                                               | Minimum allowed username length                                                         |
| `maxLength`         | `number`                                                                      | `20`                                              | Maximum allowed username length                                                         |
| `blacklist`         | `string[]`                                                                    | Built-in blacklist + profanity                    | List of forbidden words                                                                 |
| `blacklistMatch`    | `"word" \| "substring"`                                                       | `"word"`                                          | How the blacklist is matched, see [Blacklist](#blacklist)                               |
| `allowedCharacters` | `["letters", "numbers", "underscores", "dashes", "dots", "spaces", "emojis"]` | `["letters", "numbers", "underscores", "dashes"]` | Allowed character types                                                                 |
| `strictSeparators`  | `boolean`                                                                     | `false`                                           | Reject separators at the start, at the end or in a row, as in `_john` and `john..smith` |
| `trim`              | `boolean`                                                                     | `true`                                            | Trim whitespace from username                                                           |
| `lowercase`         | `boolean`                                                                     | `false`                                           | Convert username to lowercase before validation                                         |
| `uppercase`         | `boolean`                                                                     | `false`                                           | Convert username to uppercase before validation                                         |

## Blacklist

By default a blacklisted term is rejected only when it stands as a word:

| Username                                        | Result                                             |
| ----------------------------------------------- | -------------------------------------------------- |
| `admin123`, `john_admin`, `johnAdmin`, `ad_min` | Rejected                                           |
| `badminton`, `classic`, `cassandra`             | Accepted                                           |
| `xxfuckyouxx`                                   | Rejected, unambiguous profanity matches everywhere |

Digits are also read as the letters they look like, so `adm1n` is rejected like `admin`.

Set `blacklistMatch: "substring"` to reject blacklisted terms anywhere in the username. This was the only behavior before version 2, and it also rejects names such as `cassandra`.

To add your own words to the built-in list:

```typescript
import { defaultBlacklist, validate } from 'username-validator';

validate('acme_support', { blacklist: [...defaultBlacklist, 'acme'] });
```

The built-in profanity list is English only and comes from [badwords-list](https://github.com/web-mech/badwords-list) (MIT).

## Validation Result

The `validate` method returns an object with the following properties:

- `username`: The username that was validated (after any configured transformations like trimming or case conversion).
- `normalized`: The username in lowercase with only letters and numbers, useful to detect similar usernames.
- `isValid`: A boolean indicating whether the username passed all validation checks.
- `errors`: An array with a `code` and a `message` for each problem. The codes are `minLength`, `maxLength`, `blacklist`, `invalid` and `separators`.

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
