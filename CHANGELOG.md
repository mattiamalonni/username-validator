# Changelog

## 2.3.0

### Added

- `suggestAvailable`, which suggests only usernames that nobody uses yet.
- `singleAlphabet` option, to reject usernames such as `pаypal`, with a Cyrillic `а`.
- `requireLetter: "first"`, to reject usernames that do not start with a letter.

### Changed

- With `unicodeLetters`, `suggest` also offers the name in its own alphabet.
- `getLookalikeKey` and the blacklist read `ø`, `ł`, `đ`, `ħ` and `ŧ` as the plain letter. If you accept `unicodeLetters` and store the keys, compute again the ones of the usernames with these letters.

### Fixed

- `suggest` lost some letters: "Søren" gave `sren`, "Łukasz" gave `ukasz` and "Иван" gave `a`. Now it transliterates Latin, Cyrillic and Greek names.
- With `unicodeLetters`, the same username written with composed or separate accents gave two different results.
- `unicodeLetters` accepted invisible characters, accents without a letter and piles of accents.

## 2.2.0

### Added

- `suggest`, which proposes valid usernames from a name, an email address or a rejected username.
- `getLookalikeKey`, to find usernames that people could mistake for one another.
- `unicodeLetters` in `allowedCharacters`, for the letters of every alphabet.
- `allowlist` option, for words that the blacklist must not reject.
- `requireLetter` option, to reject usernames such as `123456`.
- `messages` option, to change or translate the messages of the errors.
- `match` in the `blacklist` errors, with the word that was found.
- `UsernameValidator` implements [Standard Schema](https://standardschema.dev), so forms and API libraries accept it.

### Changed

- The blacklist also finds words written with accents or with similar letters of other alphabets, such as `àdmin`.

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
