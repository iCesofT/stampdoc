import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, insertEnvio, listEnvios, updateEnvio, deleteEnvio } from '../db.js';

let n = 0;
const mk = (over = {}) => ({
  id: over.id ?? `ID${String(++n).padStart(6, '0')}`,
  createdAt: new Date(2026, 9, 20, 10, 0, n).toISOString(),
  recipient: 'Concesionario AutoXYZ',
  reason: 'Financiación',
  watermarkText: 'Solo financiación AutoXYZ',
  style: 'A',
  imageCount: 2,
  fileNames: ['a.jpg', 'b.jpg'],
  ...over,
});
const list = (db, o = {}) => listEnvios(db, { q: '', page: 1, pageSize: 10, ...o });

test('insert y list devuelve el envío', () => {
  const db = openDb(':memory:');
  const e = mk();
  insertEnvio(db, e);
  const r = list(db);
  assert.equal(r.total, 1);
  assert.deepEqual(r.items[0].fileNames, e.fileNames);
});

test('id duplicado lanza DUPLICATE', () => {
  const db = openDb(':memory:');
  const e = mk();
  insertEnvio(db, e);
  assert.throws(() => insertEnvio(db, e), (err) => err.code === 'DUPLICATE');
});

test('búsqueda por id, destinatario y motivo', () => {
  const db = openDb(':memory:');
  insertEnvio(db, mk({ id: 'K7Q2-9MXA', recipient: 'Banco Uno', reason: 'Hipoteca' }));
  insertEnvio(db, mk({ id: 'ZZZZ-ZZZZ', recipient: 'Gimnasio', reason: 'Alta socio' }));
  assert.equal(list(db, { q: 'k7q2' }).total, 1);
  assert.equal(list(db, { q: 'banco' }).total, 1);
  assert.equal(list(db, { q: 'socio' }).total, 1);
  assert.equal(list(db, { q: 'K7Q2-9MXA-2' }).items[0].id, 'K7Q2-9MXA');
});

test('q con texto añadido al id no coincide; el sufijo -N sí', () => {
  const db = openDb(':memory:');
  insertEnvio(db, mk({ id: 'ABCD-EFGH' }));
  assert.equal(list(db, { q: 'ABCD-EFGHQQ' }).total, 0);
  assert.equal(list(db, { q: 'abcd-efgh-2' }).total, 1);
  assert.equal(list(db, { q: 'ABCD-EFGH' }).total, 1);
});

test('% y _ se tratan como literales', () => {
  const db = openDb(':memory:');
  insertEnvio(db, mk({ recipient: '100% seguro' }));
  insertEnvio(db, mk({ recipient: 'otro' }));
  assert.equal(list(db, { q: '%' }).total, 1);
  assert.equal(list(db, { q: '_' }).total, 0);
});

test('paginación', () => {
  const db = openDb(':memory:');
  for (let i = 0; i < 12; i++) insertEnvio(db, mk());
  const p3 = list(db, { page: 3, pageSize: 5 });
  assert.equal(p3.items.length, 2);
  assert.equal(p3.total, 12);
  const p9 = list(db, { page: 9, pageSize: 5 });
  assert.deepEqual(p9.items, []);
  assert.equal(p9.total, 12);
});

test('update solo cambia recipient y reason', () => {
  const db = openDb(':memory:');
  const e = mk();
  insertEnvio(db, e);
  const u = updateEnvio(db, e.id, { recipient: 'Nuevo', reason: 'Otro', watermarkText: 'hack', id: 'x' });
  assert.equal(u.recipient, 'Nuevo');
  assert.equal(u.reason, 'Otro');
  assert.equal(u.watermarkText, e.watermarkText);
  assert.equal(u.id, e.id);
  assert.equal(updateEnvio(db, 'nope', { recipient: 'x' }), null);
});

test('delete devuelve true y luego false', () => {
  const db = openDb(':memory:');
  const e = mk();
  insertEnvio(db, e);
  assert.equal(deleteEnvio(db, e.id), true);
  assert.equal(deleteEnvio(db, e.id), false);
});
