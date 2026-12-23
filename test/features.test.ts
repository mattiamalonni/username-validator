import type { StandardSchemaV1 } from '@standard-schema/spec';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  defaultBlacklist,
  getLookalikeKey,
  suggest,
  suggestAvailable,
  UsernameValidator,
  validate,
} from '../src/index.ts';

const codes = (...args: Parameters<typeof validate>) =>
  validate(...args).errors.map(({ code }) => code);

describe('Unicode letters', () => {
  const allowedCharacters = ['unicodeLetters', 'numbers'] as const;

  it.each(['Željko', 'Дмитрий', 'français', 'Ångström', 'ひらがなです'])('accepts %s', (name) => {
    expect(codes(name, { allowedCharacters })).toEqual([]);
    expect(codes(name)).toEqual(['invalid']);
  });

  it.each(['аdministrаtor', 'àdmin', 'ａｄｍｉｎ', 'АDMIN', 'shít42'])('rejects %s', (name) => {
    expect(codes(name, { allowedCharacters, minLength: 1 })).toEqual(['blacklist']);
  });
});

describe('Unicode safety', () => {
  const allowedCharacters = ['letters', 'unicodeLetters', 'numbers'] as const;
  const options = { allowedCharacters, minLength: 1 };

  it('returns the same username however its accents are written', () => {
    expect(validate('andre\u0301', options).username).toBe('andr\u00e9');
  });

  it.each([
    ['a Hangul filler', 'paul\u3164'],
    ['a variation selector', 'paul\uFE0F'],
    ['a zero-width space', 'paul\u200B'],
    ['a mark without a letter', '\u0301paul'],
    ['a pile of marks', `z${'\u0335'.repeat(9)}algo`],
  ])('rejects %s', (_, name) => {
    expect(codes(name, options)).toEqual(['invalid']);
  });

  it.each(['हिन्दी', 'ภาษาไทยนี้', 'שָׁלוֹם', 'عَرَبِيّ', 'Việt', '한국어'])('accepts %s', (name) => {
    expect(codes(name, { ...options, singleAlphabet: true })).toEqual([]);
  });

  it('is fast with long texts', () => {
    const start = performance.now();
    expect(codes(`${'a'.repeat(5000)}!`, { ...options, maxLength: 9999 })).toEqual(['invalid']);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it('can reject mixed alphabets', () => {
    const single = { ...options, singleAlphabet: true };
    expect(codes('pаypаl', options)).toEqual([]);
    expect(codes('pаypаl', single)).toEqual(['alphabet']);
    expect(codes('иван42', single)).toEqual([]);
    expect(codes('Yuki雪ゆき', single)).toEqual([]);
  });
});

describe('Lookalike key', () => {
  it('is the same for usernames that look the same', () => {
    const names = [
      'paul_smith',
      'PaulSmith',
      'pau1.smith',
      'PAUL-SMITH',
      'раul smіth',
      'päul_smith',
    ];
    expect(new Set(names.map(getLookalikeKey)).size).toBe(1);
  });

  it('is different for the others', () => {
    const names = ['paul', 'paula', 'paul2', 'paul3', 'saul', 'Павел', '王', '李'];
    expect(new Set(names.map(getLookalikeKey)).size).toBe(names.length);
  });
});

describe('Allowlist', () => {
  it('removes words from the blacklist', () => {
    expect(codes('support_john', { allowlist: ['Support'] })).toEqual([]);
    expect(codes('support_admin', { allowlist: ['support'] })).toEqual(['blacklist']);
  });

  it('accepts names that contain a blacklisted word', () => {
    expect(codes('mcassholeson')).toEqual(['blacklist']);
    expect(codes('mcassholeson', { allowlist: ['mcassholeson'] })).toEqual([]);
    expect(codes('mcassholeson_asshole', { allowlist: ['mcassholeson'] })).toEqual(['blacklist']);
    const options = { blacklist: ['ass'], blacklistMatch: 'substring' } as const;
    expect(codes('cassandra', { ...options, allowlist: ['cassandra'] })).toEqual([]);
  });

  it('never changes the lists it receives', () => {
    const allowlist = Object.freeze(['a', 'bbb', 'cc']);
    expect(() => validate('john_smith', { allowlist })).not.toThrow();
    expect(defaultBlacklist).toContain('admin');
  });
});

describe('Errors', () => {
  it('tells which word was found', () => {
    expect(validate('john_adm1n').errors).toEqual([
      { code: 'blacklist', message: 'Username contains a blacklisted word.', match: 'admin' },
    ]);
  });

  it('uses custom messages', () => {
    const messages = {
      minLength: ({ minLength }: { minLength: number }) => `Almeno ${minLength} caratteri.`,
      blacklist: ({ match }: { match?: string }) => `"${match}" non si può usare.`,
    };
    expect(validate('root', { messages }).errors.map(({ message }) => message)).toEqual([
      'Almeno 6 caratteri.',
      '"root" non si può usare.',
    ]);
  });

  it('can require a letter', () => {
    expect(codes('123456')).toEqual([]);
    expect(codes('123_456', { requireLetter: true })).toEqual(['letter']);
    expect(codes('12345a', { requireLetter: true })).toEqual([]);
    expect(codes('12345a', { requireLetter: 'first' })).toEqual(['firstLetter']);
    expect(codes('a12345', { requireLetter: 'first' })).toEqual([]);
  });
});

describe('Standard Schema', () => {
  const validator = new UsernameValidator({ lowercase: true });

  it('matches the official types', () => {
    const schema: StandardSchemaV1<string, string> = validator;
    expect(schema['~standard'].version).toBe(1);
  });

  it('returns the value or the issues', () => {
    const schema = validator['~standard'];
    expect(schema.validate(' John_Smith ')).toEqual({ value: 'john_smith' });
    expect(schema.validate('admin1')).toMatchObject({ issues: [{ code: 'blacklist' }] });
    expect(schema.validate(42)).toMatchObject({ issues: [{ message: expect.any(String) }] });
  });

  it('can be used inside a Zod schema', () => {
    const schema = z.object({
      username: z.string().check(({ value, issues }) => {
        for (const { message } of validator.validate(value).errors) {
          issues.push({ code: 'custom', message, input: value });
        }
      }),
    });
    expect(schema.safeParse({ username: 'john_smith' }).success).toBe(true);
    expect(schema.safeParse({ username: 'admin1' }).success).toBe(false);
  });
});

const random = () => 0.42;

describe('Suggestions', () => {
  it('combines the words of a name', () => {
    expect(suggest('John Smith', { random })).toEqual([
      'johnsmith',
      'john_smith',
      'john-smith',
      'jsmith',
      'johnsmith42',
    ]);
  });

  it('reads email addresses and other alphabets', () => {
    expect(suggest('renee.oneil@example.com', { count: 1 })).toEqual(['reneeoneil']);
    expect(suggest("Renée O'Neil", { count: 1 })).toEqual(['reneeoneil']);
  });

  it.each([
    ['Søren Kierkegaard', 'sorenkierkegaard'],
    ['Łukasz Żak', 'lukaszzak'],
    ['Weiß Groß', 'weissgross'],
    ['Đorđe Æsir', 'dordeaesir'],
    ['Иван Петров', 'ivanpetrov'],
    ['Дмитрий Щукин', 'dmitriyshchukin'],
    ['Γιώργος Παπαδόπουλος', 'giorgospapadopoulos'],
    ['Pаul Smith', 'paulsmith'],
  ])('transliterates %s', (name, username) => {
    expect(suggest(name, { count: 1 })).toEqual([username]);
  });

  it('also keeps the original letters when they are allowed', () => {
    const allowedCharacters = ['unicodeLetters'] as const;
    expect(suggest('Иван Петров', { allowedCharacters, count: 9 })).toEqual(
      expect.arrayContaining(['иванпетров', 'ivanpetrov']),
    );
    expect(suggest('山田 太郎', { allowedCharacters, minLength: 2, count: 1 })).toEqual([
      '山田太郎',
    ]);
  });

  it('returns only valid usernames, as many as asked', () => {
    const validator = new UsernameValidator({ maxLength: 12, strictSeparators: true });
    for (const input of ['Al', 'Maximilian Featherstonehaugh', 'admin', 'john_admin', 'x y z']) {
      const suggestions = validator.suggest(input, { count: 8 });
      expect(suggestions.every((name) => validator.validate(name).isValid)).toBe(true);
      expect(new Set(suggestions).size).toBe(input === 'admin' ? 0 : 8);
    }
  });

  it('leaves out the ones in use and what looks like them', () => {
    const suggestions = suggest('John Smith', { exclude: ['John.Smith', 'jsm1th'] });
    expect(suggestions).toHaveLength(5);
    expect(suggestions).not.toContain('john_smith');
    expect(suggestions).not.toContain('jsmith');
  });

  it('gives up when nothing is possible', () => {
    expect(suggest('')).toEqual([]);
    expect(suggest('李')).toEqual([]);
    expect(suggest('Al', { allowedCharacters: ['letters'] })).toEqual([]);
  });
});

describe('Available suggestions', () => {
  it('leaves out the taken ones, with one query when possible', async () => {
    const taken = new Set(['johnsmith', 'jsmith']);
    const findTaken = vi.fn(async (names: string[]) => names.filter((name) => taken.has(name)));
    const names = await suggestAvailable('John Smith', { findTaken, count: 3 });
    expect(names).toHaveLength(3);
    // john_smith looks like johnsmith
    expect(names.every((name) => /^(?:john[_-]?smith|jsmith|john|smith)\d+$/.test(name))).toBe(
      true,
    );
    expect(findTaken).toHaveBeenCalledTimes(1);
  });

  it('asks again until there are enough, and then gives up', async () => {
    let calls = 0;
    const busyAtFirst = (names: string[]) => (++calls < 3 ? names : []);
    expect(await suggestAvailable('John Smith', { findTaken: busyAtFirst })).toHaveLength(5);
    expect(calls).toBe(3);

    const busy = vi.fn((names: string[]) => names);
    expect(await suggestAvailable('John Smith', { findTaken: busy })).toEqual([]);
    expect(busy).toHaveBeenCalledTimes(5);
    expect(await suggestAvailable('admin', { findTaken: busy })).toEqual([]);
  });
});
