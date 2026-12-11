import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { openDb } from './db.js';
import { createApp } from './app.js';

const dbPath = process.env.DB_PATH ?? 'data/stampdoc.db';
mkdirSync(dirname(dbPath), { recursive: true });
const port = Number(process.env.PORT ?? 3000);
createApp(openDb(dbPath)).listen(port, '0.0.0.0', () => console.log(`StampDoc escuchando en http://0.0.0.0:${port}`));
