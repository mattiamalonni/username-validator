import type { StandardSchemaV1 } from '@standard-schema/spec';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  defaultBlacklist,
  getLookalikeKey,
  suggest,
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
