import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildWeb } from '../../scripts/build-web.js';

test('buildWeb genera un sitio estático sin registro', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'sd-')), 'dist');
  buildWeb(out);
  assert.match(readFileSync(join(out, 'config.js'), 'utf8'), /MODE = 'web'/);
  assert.ok(existsSync(join(out, 'index.html')));
  assert.ok(existsSync(join(out, 'vendor/opencv.js')));
  assert.ok(!existsSync(join(out, 'registry.js')));
});
