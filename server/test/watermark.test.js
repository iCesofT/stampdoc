import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, watermarkLine, tilePositions, sizeFactor, DEFAULT_SIZE } from '../../public/watermark.js';

test('sizeFactor crece con el tamaño 1-5 y el tamaño por defecto vale 1', () => {
  const f = [1, 2, 3, 4, 5].map(sizeFactor);
  assert.deepEqual([...f].sort((a, b) => a - b), f);
  assert.equal(new Set(f).size, 5);
  assert.equal(sizeFactor(DEFAULT_SIZE), 1);
  assert.equal(sizeFactor(99), sizeFactor(5));
  assert.equal(sizeFactor(undefined), 1);
});

test('formatDate da dd/mm/aaaa local', () => {
  assert.equal(formatDate(new Date(2026, 9, 20)), '20/10/2026');
  assert.equal(formatDate(new Date(2026, 0, 5)), '05/01/2026');
});

test('watermarkLine compone texto, fecha e id', () => {
  assert.equal(
    watermarkLine({ text: 'Solo financiación AutoXYZ', date: '20/10/2026', id: 'K7Q2-9MXA-1', style: 'A' }),
    'Solo financiación AutoXYZ · 20/10/2026 · K7Q2-9MXA-1',
  );
});

test('tilePositions cubre el lienzo incluso rotado', () => {
  const p = tilePositions(1000, 800, 100);
  assert.ok(p.some((q) => q.x < 0) && p.some((q) => q.y < 0));
  assert.ok(Math.max(...p.map((q) => q.x)) >= 1000);
  assert.ok(Math.max(...p.map((q) => q.y)) >= 800);
});
