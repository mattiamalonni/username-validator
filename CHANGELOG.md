# Changelog

## 2.1.0

### Added

- Digits are also read as the letters they look like, so `adm1n` and `r00t` are rejected.
- `strictSeparators` option, to reject usernames such as `_john` and `john..smith`.

### Changed

- The blacklist is prepared once for each validator, instead of for each username.

### Fixed

- Options passed to the `validate` method are added to the ones of the instance, instead of replacing all of them.

## 2.0.0

This version changes which usernames are accepted. Set `blacklistMatch: "substring"` to match the blacklist as before.

### Changed

- **Breaking:** blacklisted terms are rejected only when they stand as a word, so `cassandra`, `classic` and `assistant` are now valid. Unambiguous profanity is still rejected anywhere.
- **Breaking:** the built-in profanity list is complete. It used to stop at the letter F.

### Added

- `blacklistMatch` option.
- `"dots"` in `allowedCharacters` ([#1](https://github.com/mattiamalonni/username-validator/issues/1)).

### Fixed

- Words in a custom blacklist were ignored when they contained uppercase letters.
- The `"emojis"` option also accepted digits, `#` and `*`, and rejected emojis made of several characters, such as families and flags.
