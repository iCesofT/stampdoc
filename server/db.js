import { DatabaseSync } from 'node:sqlite';

const COLUMNS = 'id, createdAt, recipient, reason, watermarkText, style, imageCount, fileNames';

export function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS envios (
    id TEXT PRIMARY KEY,
    createdAt TEXT NOT NULL,
    recipient TEXT NOT NULL,
    reason TEXT NOT NULL,
    watermarkText TEXT NOT NULL,
    style TEXT NOT NULL,
    imageCount INTEGER NOT NULL,
    fileNames TEXT NOT NULL
  )`);
  return db;
}

const fromRow = (r) => (r ? { ...r, fileNames: JSON.parse(r.fileNames) } : null);
const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

export function insertEnvio(db, e) {
  try {
    db.prepare(`INSERT INTO envios (${COLUMNS}) VALUES (?,?,?,?,?,?,?,?)`).run(
      e.id, e.createdAt, e.recipient, e.reason, e.watermarkText, e.style, e.imageCount, JSON.stringify(e.fileNames),
    );
  } catch (err) {
    if (err.errcode === 1555) { // SQLITE_CONSTRAINT_PRIMARYKEY
      const dup = new Error('DUPLICATE');
      dup.code = 'DUPLICATE';
      throw dup;
    }
    throw err;
  }
}

export function listEnvios(db, { q, page, pageSize }) {
  const like = `%${escapeLike(q)}%`;
  const where = `WHERE id LIKE @like ESCAPE '\\' OR recipient LIKE @like ESCAPE '\\'
    OR reason LIKE @like ESCAPE '\\' OR (@q <> '' AND (UPPER(@q) = UPPER(id) OR UPPER(@q) LIKE UPPER(id) || '-%'))`;
  const args = { like, q };
  const total = db.prepare(`SELECT COUNT(*) AS n FROM envios ${where}`).get(args).n;
  const items = db
    .prepare(`SELECT ${COLUMNS} FROM envios ${where} ORDER BY createdAt DESC, id LIMIT @limit OFFSET @offset`)
    .all({ ...args, limit: pageSize, offset: (page - 1) * pageSize })
    .map(fromRow);
  return { items, total };
}

export function updateEnvio(db, id, patch) {
  const cur = fromRow(db.prepare(`SELECT ${COLUMNS} FROM envios WHERE id = ?`).get(id));
  if (!cur) return null;
  const recipient = patch.recipient ?? cur.recipient;
  const reason = patch.reason ?? cur.reason;
  db.prepare('UPDATE envios SET recipient = ?, reason = ? WHERE id = ?').run(recipient, reason, id);
  return { ...cur, recipient, reason };
}

export function deleteEnvio(db, id) {
  return db.prepare('DELETE FROM envios WHERE id = ?').run(id).changes > 0;
}

export function allEnvios(db) {
  return db.prepare(`SELECT ${COLUMNS} FROM envios ORDER BY createdAt DESC, id`).all().map(fromRow);
}
