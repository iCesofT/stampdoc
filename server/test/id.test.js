import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateId, imageId } from '../../public/id.js';

test('generateId cumple el formato XXXX-XXXX sin caracteres ambiguos', () => {
  assert.match(generateId(), /^[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$/);
});

test('1000 ids sin repetición', () => {
  assert.equal(new Set(Array.from({ length: 1000 }, generateId)).size, 1000);
});

test('imageId añade sufijo base 1', () => {
  assert.equal(imageId('K7Q2-9MXA', 1), 'K7Q2-9MXA-2');
});
