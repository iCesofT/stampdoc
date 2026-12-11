import express from 'express';
import { fileURLToPath } from 'node:url';
import { insertEnvio, listEnvios, updateEnvio, deleteEnvio, allEnvios } from './db.js';
import { toCsv } from './csv.js';

const PAGE_SIZES = [5, 10, 20, 50];
const STYLES = ['A', 'B', 'C'];
const MAX_LEN = 200;
// Mismo alfabeto que public/id.js (sin I, L, O, 0, 1).
const ID_RE = /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

const clean = (v) => (typeof v === 'string' ? v.trim() : '');
const okText = (s) => s.length > 0 && s.length <= MAX_LEN;

export function createApp(db) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
  // OpenCV.js se sirve desde node_modules: se carga solo al elegir una imagen y no sale del equipo.
  app.use('/vendor', express.static(fileURLToPath(new URL('../node_modules/@techstark/opencv-js/dist', import.meta.url)), { index: false }));

  app.post('/api/envios', (req, res) => {
    const b = req.body ?? {};
    const e = {
      id: clean(b.id), recipient: clean(b.recipient), reason: clean(b.reason), watermarkText: clean(b.watermarkText),
      style: b.style, fileNames: Array.isArray(b.fileNames) ? b.fileNames.map(clean) : [],
    };
    const valid = ID_RE.test(e.id) && [e.recipient, e.reason, e.watermarkText].every(okText) && STYLES.includes(e.style)
      && e.fileNames.length > 0 && e.fileNames.every(okText);
    if (!valid) return res.status(400).json({ error: 'Datos inválidos' });
    const envio = { ...e, createdAt: new Date().toISOString(), imageCount: e.fileNames.length };
    try {
      insertEnvio(db, envio);
    } catch (err) {
      if (err.code === 'DUPLICATE') return res.status(409).json({ error: 'ID duplicado' });
      throw err;
    }
    res.status(201).json(envio);
  });

  app.get('/api/envios', (req, res) => {
    const pageSize = Number(req.query.pageSize ?? 10);
    const page = Math.max(1, Math.floor(Number(req.query.page ?? 1)) || 1);
    if (!PAGE_SIZES.includes(pageSize)) return res.status(400).json({ error: 'pageSize inválido' });
    const { items, total } = listEnvios(db, { q: clean(req.query.q), page, pageSize });
    res.json({ items, total, page, pageSize });
  });

  app.get('/api/envios.csv', (_req, res) => {
    res.type('text/csv').set('Content-Disposition', 'attachment; filename="registro.csv"').send(toCsv(allEnvios(db)));
  });

  app.patch('/api/envios/:id', (req, res) => {
    const patch = {};
    for (const k of ['recipient', 'reason']) {
      if (req.body?.[k] === undefined) continue;
      patch[k] = clean(req.body[k]);
      if (!okText(patch[k])) return res.status(400).json({ error: `${k} inválido` });
    }
    const updated = updateEnvio(db, req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'No existe' });
    res.json(updated);
  });

  app.delete('/api/envios/:id', (req, res) => {
    res.status(deleteEnvio(db, req.params.id) ? 204 : 404).end();
  });

  return app;
}
