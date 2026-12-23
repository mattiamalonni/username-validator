import { describe, it, expect } from 'vitest';
import { UsernameValidator, validate } from '../src/index.ts';

describe('UsernameValidator', () => {
  it('should normalize the username', () => {
    const result = validate('  U-ser_Na⚡️me!  ');
    expect(result.normalized).toBe('username');
  });

  it('should trim the username', () => {
    const result = validate('  username  ');
    expect(result.username).toBe('username');
  });

  it('should convert the username to lowercase', () => {
    const result = validate('UserName', { lowercase: true });
    expect(result.username).toBe('username');
  });

  it('should convert the username to uppercase', () => {
    const result = validate('UserName', { uppercase: true });
    expect(result.username).toBe('USERNAME');
  });

  it('should fail because the username is too short', () => {
    const result = validate('meh');
    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({
      code: 'minLength',
      message: 'Username must be at least 6 characters long.',
    });
  });

  it('should fail because the username is too long', () => {
    const result = validate('john_doe-12345678901234567890');
    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({
      code: 'maxLength',
      message: 'Username must be at most 20 characters long.',
    });
  });

  it('should fail because the username contains invalid characters', () => {
    const result = validate('meh@regarding');
    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({
      code: 'invalid',
      message: 'Username contains invalid characters.',
    });
  });

  it('should fail because the username contains a blacklisted word', () => {
    const result = validate('administrator');
    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({
      code: 'blacklist',
      message: 'Username contains a blacklisted word.',
      match: 'administrator',
    });
  });

  it('should pass with a valid username', () => {
    const result = validate('john_doe-123');
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
  });
});

describe('Blacklist', () => {
  it.each([
    'classic',
    'assistant',
    'cassandra',
    'rootbeer',
    'peacock',
    'analyst1',
    'newsletter',
    'badminton',
    'scunthorpe',
    'yoshitaka',
    'john404',
  ])('should accept %s', (username) => {
    expect(validate(username).errors).toEqual([]);
  });

  it.each([
    'admin123',
    'john_admin',
    'johnAdmin',
    'Admin-John',
    'ad_min',
    'sys-admin',
    'shit_head',
    'xxfuckyouxx',
    'f_u_c_k_1',
    'WhoreHouse',
  ])('should reject %s', (username) => {
    expect(validate(username, { minLength: 1 }).errors.map((e) => e.code)).toEqual(['blacklist']);
  });

  it('should detect words before converting the case', () => {
    expect(validate('johnAdmin', { lowercase: true }).isValid).toBe(false);
  });

  it('should reject reserved numbers only as the whole username', () => {
    expect(validate('404', { minLength: 1 }).isValid).toBe(false);
  });

  it('should ignore the case of custom words and empty entries', () => {
    expect(validate('acme_corp', { blacklist: ['ACME'] }).isValid).toBe(false);
    expect(validate('johnsmith', { blacklist: [''] }).isValid).toBe(true);
    expect(validate('johnsmith', { blacklist: ['fuck'] }).isValid).toBe(true);
  });

  it('should match anywhere with blacklistMatch: substring', () => {
    expect(validate('classic', { blacklistMatch: 'substring' }).isValid).toBe(false);
    expect(validate('myacmeco', { blacklist: ['Acme'], blacklistMatch: 'substring' }).isValid).toBe(
      false,
    );
  });
});

describe('Lookalikes', () => {
  it.each(['adm1n', '4dm1n_john', 'r00t', 'sh1thead', 'xxb1tchxx', 'wh0re_house', 'supp0rt'])(
    'should reject %s',
    (username) => {
      expect(validate(username, { minLength: 1 }).errors.map((e) => e.code)).toEqual(['blacklist']);
    },
  );

  it.each(['john1990', 'm4rk_smith', 'agent007', 'r2d2_c3po', 'l33t_player'])(
    'should accept %s',
    (username) => {
      expect(validate(username, { blacklist: ['admin', 'root', 'ass', 'test'] }).errors).toEqual(
        [],
      );
    },
  );
});

describe('Separators', () => {
  const options = {
    strictSeparators: true,
    allowedCharacters: ['letters', 'underscores', 'dots'] as const,
  };

  it.each(['_johnsmith', 'johnsmith.', 'john__smith', 'john._smith'])(
    'should reject %s only when strict',
    (username) => {
      expect(validate(username, options).errors.map((e) => e.code)).toEqual(['separators']);
      expect(validate(username, { ...options, strictSeparators: false }).isValid).toBe(true);
    },
  );

  it('should accept single separators', () => {
    expect(validate('john.smith_jr', options).isValid).toBe(true);
  });
});

describe('Instances', () => {
  it('should keep the options of the instance when validating with others', () => {
    const validator = new UsernameValidator({ minLength: 3, blacklist: ['acme'] });
    expect(validator.validate('bob', { maxLength: 5 }).isValid).toBe(true);
    expect(validator.validate('acme', { maxLength: 5 }).isValid).toBe(false);
    expect(validator.validate('bobby_smith').isValid).toBe(true);
  });

  it('should use the default for undefined options', () => {
    expect(validate('bob', { minLength: undefined }).isValid).toBe(false);
  });
});

describe('Allowed characters', () => {
  it('should accept dots only when enabled', () => {
    expect(validate('john.smith').isValid).toBe(false);
    expect(validate('john.smith', { allowedCharacters: ['letters', 'dots'] }).isValid).toBe(true);
    expect(validate('john.admin', { allowedCharacters: ['letters', 'dots'] }).isValid).toBe(false);
  });

  it('should not treat digits and symbols as emojis', () => {
    const options = { allowedCharacters: ['emojis' as const], minLength: 1 };
    expect(validate('123456', options).isValid).toBe(false);
    expect(validate('#*', options).isValid).toBe(false);
    expect(validate('\u200d', options).isValid).toBe(false);
    expect(validate('⚡️👍🏽👨‍👩‍👧🇮🇹', options).isValid).toBe(true);
  });

  it('should reject everything when no character is allowed', () => {
    expect(validate('username', { allowedCharacters: [] }).isValid).toBe(false);
  });
});
