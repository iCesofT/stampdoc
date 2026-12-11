import { cpSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

// Sitio estático de la versión web: mismo front, MODE='web' y sin pantalla de registro.
export function buildWeb(out = root('dist-web')) {
  rmSync(out, { recursive: true, force: true });
  cpSync(root('public'), out, { recursive: true });
  rmSync(`${out}/registry.js`);
  writeFileSync(`${out}/config.js`, "export const MODE = 'web';\n");
  const html = readFileSync(`${out}/index.html`, 'utf8').replace(/\s*<nav>[\s\S]*?<\/nav>/, '');
  writeFileSync(`${out}/index.html`, html);
  mkdirSync(`${out}/vendor`);
  cpSync(root('node_modules/@techstark/opencv-js/dist/opencv.js'), `${out}/vendor/opencv.js`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Versión web generada en ${buildWeb()}`);
