// Runs on the oldest supported version of Node.js, where the development tools do not work
import assert from 'node:assert/strict';

import { validate } from '../dist/index.js';

assert.equal(validate('cassandra').isValid, true);
assert.equal(validate('john_adm1n').isValid, false);
console.log(`OK on Node.js ${process.version}`);
