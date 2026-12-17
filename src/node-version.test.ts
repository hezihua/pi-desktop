import assert from 'node:assert/strict';
import test from 'node:test';
import { isNode24OrNewer } from './node-version.ts';

test('24 及以上通过', () => {
  assert.equal(isNode24OrNewer('v24.0.0'), true);
  assert.equal(isNode24OrNewer('24.22.3'), true);
  assert.equal(isNode24OrNewer('v26.13.0'), true);
});

test('24 以下拒绝', () => {
  assert.equal(isNode24OrNewer('v22.19.0'), false);
  assert.equal(isNode24OrNewer('v23.11.0'), false);
  assert.equal(isNode24OrNewer(''), false);
});
