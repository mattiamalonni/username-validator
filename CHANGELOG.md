# Changelog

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
