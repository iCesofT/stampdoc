import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../db.js';
import { createApp } from '../app.js';
import { toCsv } from '../csv.js';

let server, base;
before(async () => {
  server = createApp(openDb(':memory:')).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const body = (over = {}) => ({
  id: 'K7Q2-9MXA', recipient: 'AutoXYZ', reason: 'Financiación',
  watermarkText: 'Solo financiación', style: 'B', fileNames: ['dni-front.jpg', 'dni-back.jpg'], ...over,
});
const post = (b) => fetch(`${base}/api/envios`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const patch = (id, b) => fetch(`${base}/api/envios/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });

test('POST válido devuelve 201 y aparece en GET', async () => {
  const r = await post(body());
  assert.equal(r.status, 201);
  const e = await r.json();
  assert.equal(e.imageCount, 2);
  assert.ok(e.createdAt);
  const list = await (await fetch(`${base}/api/envios`)).json();
  assert.equal(list.total, 1);
  assert.equal(list.items[0].id, 'K7Q2-9MXA');
});

test('POST inválido devuelve 400', async () => {
  assert.equal((await post(body({ id: 'AAAA-2222', recipient: '   ' }))).status, 400);
  assert.equal((await post(body({ id: 'AAAA-3333', style: 'Z' }))).status, 400);
  assert.equal((await post(body({ id: 'AAAA-4444', fileNames: [] }))).status, 400);
  assert.equal((await post(body({ id: 'AAAA-5555', reason: 'x'.repeat(201) }))).status, 400);
});

test('POST con id de formato inválido devuelve 400', async () => {
  for (const id of ['%', 'abc', 'ABCD-EFG', 'ABCD-EFGHQ', 'ILO0-1111', 'abcd-efgh']) {
    assert.equal((await post(body({ id }))).status, 400, id);
  }
});

test('POST con id repetido devuelve 409', async () => {
  assert.equal((await post(body({ id: 'DUPE-2222' }))).status, 201);
  assert.equal((await post(body({ id: 'DUPE-2222' }))).status, 409);
});

test('GET valida pageSize y tolera página fuera de rango', async () => {
  assert.equal((await fetch(`${base}/api/envios?pageSize=7`)).status, 400);
  const r = await fetch(`${base}/api/envios?page=99&pageSize=5`);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.items, []);
  assert.ok(j.total >= 1);
});

test('PATCH cambia recipient y 404 si no existe', async () => {
  await post(body({ id: 'PATC-2222' }));
  const r = await patch('PATC-2222', { recipient: 'Nuevo' });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).recipient, 'Nuevo');
  assert.equal((await patch('NOPE', { recipient: 'x' })).status, 404);
  assert.equal((await patch('PATC-2222', { recipient: '  ' })).status, 400);
});

test('DELETE devuelve 204 y luego 404', async () => {
  await post(body({ id: 'DEKK-2222' }));
  assert.equal((await fetch(`${base}/api/envios/DEKK-2222`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${base}/api/envios/DEKK-2222`, { method: 'DELETE' })).status, 404);
});

test('CSV neutraliza fórmulas y escapa comillas', () => {
  const csv = toCsv([{ id: 'A', createdAt: 't', recipient: '=HYPERLINK(1)', reason: 'di "hola"', watermarkText: '+x', style: 'A', imageCount: 1, fileNames: ['a.jpg'] }]);
  assert.match(csv, /"'=HYPERLINK\(1\)"/);
  assert.match(csv, /"di ""hola"""/);
  assert.match(csv, /"'\+x"/);
});

test('GET /vendor/opencv.js sirve la librería de visión', async () => {
  const r = await fetch(`${base}/vendor/opencv.js`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /javascript/);
});

test('GET /api/envios.csv sirve text/csv', async () => {
  const r = await fetch(`${base}/api/envios.csv`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/csv/);
});
