// Runs on the oldest supported version of Node.js, where the development tools do not work
import assert from 'node:assert/strict';

import { suggest, validate } from '../dist/index.js';

assert.equal(validate('cassandra').isValid, true);
assert.equal(validate('john_adm1n').isValid, false);
assert.deepEqual(suggest('Søren Иван', { count: 1 }), ['sorenivan']);
const options = { allowedCharacters: ['unicodeLetters'], singleAlphabet: true, minLength: 1 };
assert.equal(validate('иван', options).isValid, true);
assert.equal(validate('pаul', options).isValid, false);
console.log(`OK on Node.js ${process.version}`);
