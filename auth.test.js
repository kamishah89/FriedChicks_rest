import test from 'node:test';
import assert from 'node:assert/strict';
import { loginEmail, normalizeUsername, validUsername } from './auth.js';

test('username normalization produces a stable sign-in identifier', () => {
  assert.equal(normalizeUsername('  Store.Manager  '), 'store.manager');
  assert.equal(loginEmail('Store.Manager'), 'store.manager@login.friedchicks.invalid');
});

test('username validation enforces supported characters and length', () => {
  assert.equal(validUsername('cashier_1'), true);
  assert.equal(validUsername('ab'), false);
  assert.equal(validUsername('-cashier'), false);
  assert.equal(validUsername('cashier@shop'), false);
  assert.equal(validUsername('a'.repeat(31)), false);
});
