import { generateId, imageId } from './id.js';
import { MODE } from './config.js';
import { toCsv } from './csv.js';
import { drawWatermark, formatDate } from './watermark.js';
import { createCropEditor } from './crop.js';
import { loadCv } from './cv.js';
import { detectQuad, warpQuad, fullQuad } from './scan.js';

const MAX_SIDE = 3000;
const THUMB_SIDE = 900;

const toCanvas = (src, maxSide) => {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k);
  c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
};

async function decode(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const canvas = toCanvas(bmp, MAX_SIDE);
    bmp.close();
    return canvas;
  } catch {
    throw new Error(`No se puede leer "${file.name}" como imagen (¿formato HEIC u otro no soportado?).`);
  }
}

const isFull = (quad, w, h) => quad.every((p, i) => Math.hypot(p.x - fullQuad(w, h)[i].x, p.y - fullQuad(w, h)[i].y) < 1);

// Devuelve el documento ya enderezado (o la imagen tal cual si el recorte es completo).
async function flatten(item, small) {
  const base = small ? item.small : item.source;
  if (isFull(item.quad, item.source.width, item.source.height)) return base;
  const { cv } = await loadCv();
  const k = base.width / item.source.width;
  const img = base.getContext('2d').getImageData(0, 0, base.width, base.height);
  const out = warpQuad(cv, img, item.quad.map((p) => ({ x: p.x * k, y: p.y * k })), MAX_SIDE);
  const c = document.createElement('canvas');
  c.width = out.width;
  c.height = out.height;
  c.getContext('2d').putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
  return c;
}

function render(canvas, src, opts) {
  const c = toCanvas(src, MAX_SIDE);
  canvas.width = c.width;
  canvas.height = c.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(c, 0, 0);
  drawWatermark(ctx, canvas.width, canvas.height, opts);
}

const toBlob = (canvas) => new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
const baseName = (name) => name.replace(/\.[^.]+$/, '');

const LS_KEY = 'stampdoc.registro';
const loadLocal = () => JSON.parse(localStorage.getItem(LS_KEY) || '[]');
const saveLocal = (envio) => localStorage.setItem(LS_KEY, JSON.stringify([...loadLocal(), envio]));

export function initMarkScreen(root) {
  const $ = (id) => root.querySelector(`#${id}`);
  const form = $('mark-form');
  const status = $('mark-status');
  const preview = $('preview');
  const downloads = $('downloads');
  const itemsEl = $('items');
  let items = [];
  let selected = -1;
  let previewId = generateId();
  let previewToken = 0;
  const web = MODE === 'web';
  if (web) {
    $('web-note').hidden = false;
    $('export-csv').hidden = false;
    $('export-csv').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([toCsv(loadLocal())], { type: 'text/csv' }));
      a.download = 'registro.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }

  const setStatus = (msg, error = false) => {
    status.textContent = msg;
    status.classList.toggle('error', error);
  };
  const wmText = () => $('wm-text').value.trim() || 'Texto de la marca';
  const STYLE = 'B'; // estilo fijo: Central + banda ID
  const snapshot = () => ({ text: wmText(), date: formatDate(new Date()), style: STYLE, size: Number(form.elements.size.value), color: form.elements.color.value });
  const optsFor = (id, snap = snapshot()) => ({ ...snap, id });

  async function drawPreview() {
    const item = items[selected];
    if (!item) return;
    const token = ++previewToken;
    try {
      const flat = await flatten(item, true);
      if (token === previewToken) render(preview, flat, optsFor(imageId(previewId, selected)));
    } catch (err) {
      if (token === previewToken) setStatus(err.message, true);
    }
  }

  const editor = createCropEditor($('crop'), (quad) => {
    if (items[selected]) items[selected].quad = quad;
    drawPreview();
  });

  function renderThumbs() {
    itemsEl.replaceChildren(...items.map((item, i) => {
      const b = document.createElement('div');
      b.className = `item${i === selected ? ' selected' : ''}`;
      b.append(toCanvas(item.small, 160));
      b.addEventListener('click', () => select(i));
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'rm';
      rm.textContent = '×';
      rm.setAttribute('aria-label', `Quitar ${item.file.name}`);
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        items.splice(i, 1);
        downloads.replaceChildren();
        select(Math.min(selected, items.length - 1));
      });
      b.append(rm);
      return b;
    }));
  }

  function select(i) {
    selected = i;
    renderThumbs();
    if (items[i]) {
      editor.setImage(items[i].source, items[i].quad);
      drawPreview();
    } else {
      $('crop').getContext('2d').clearRect(0, 0, $('crop').width, $('crop').height);
      preview.getContext('2d').clearRect(0, 0, preview.width, preview.height);
    }
  }

  async function detect(item) {
    const { cv } = await loadCv();
    const k = item.small.width / item.source.width;
    const img = item.small.getContext('2d').getImageData(0, 0, item.small.width, item.small.height);
    const q = detectQuad(cv, img);
    return q ? q.map((p) => ({ x: p.x / k, y: p.y / k })) : null;
  }

  async function autoDetect(item) {
    try {
      const q = await detect(item);
      item.quad = q ?? fullQuad(item.source.width, item.source.height);
      setStatus(q ? '' : 'No se detectó el documento: ajusta las esquinas a mano.');
    } catch (err) {
      setStatus(`${err.message} Ajusta las esquinas a mano.`, true);
    }
    if (items[selected] === item) select(selected);
  }

  async function addFiles(fileList) {
    downloads.replaceChildren();
    setStatus('');
    for (const file of fileList) {
      try {
        const source = await decode(file);
        const item = { file, source, small: toCanvas(source, THUMB_SIDE), quad: fullQuad(source.width, source.height) };
        items.push(item);
        select(items.length - 1);
        await autoDetect(item);
      } catch (err) {
        setStatus(err.message, true);
      }
    }
  }
  for (const id of ['files', 'camera']) {
    $(id).addEventListener('change', async (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      await addFiles(files);
    });
  }

  $('redetect').addEventListener('click', () => items[selected] && autoDetect(items[selected]));
  $('fullimg').addEventListener('click', () => {
    const item = items[selected];
    if (item) editor.setQuad(fullQuad(item.source.width, item.source.height));
  });
  form.addEventListener('input', drawPreview);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    downloads.replaceChildren();
    if (!items.length) return setStatus('Añade al menos una imagen.', true);
    const btn = $('generate');
    btn.disabled = true;
    setStatus(web ? 'Generando…' : 'Registrando…');
    // Se congela lo que se registra: lo impreso en las imágenes debe coincidir con el registro aunque el usuario edite el formulario durante el envío.
    const snap = snapshot();
    const fields = { recipient: $('recipient').value, reason: $('reason').value };
    const batch = items.map((it) => ({ ...it, quad: it.quad.map((p) => ({ ...p })) }));
    try {
      let id, res;
      if (web) {
        id = generateId();
        saveLocal({
          id, createdAt: new Date().toISOString(), ...fields, watermarkText: snap.text, style: snap.style,
          imageCount: batch.length, fileNames: batch.map((_, i) => `${imageId(id, i)}.jpg`),
        });
      }
      else for (let attempt = 0; attempt < 3; attempt++) {
        id = generateId();
        res = await fetch('/api/envios', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            id, ...fields, watermarkText: snap.text, style: snap.style, fileNames: batch.map((_, i) => `${imageId(id, i)}.jpg`),
          }),
        });
        if (res.status !== 409) break;
      }
      if (!web && !res.ok) throw new Error('No se pudo registrar el envío; no se genera ninguna imagen.');

      const canvas = document.createElement('canvas');
      for (const [i, item] of batch.entries()) {
        render(canvas, await flatten(item, false), optsFor(imageId(id, i), snap));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await toBlob(canvas));
        a.download = `${imageId(id, i)}.jpg`;
        a.textContent = `Descargar ${baseName(item.file.name)} (${imageId(id, i)})`;
        downloads.append(a);
      }
      previewId = id;
      setStatus(web ? `ID ${id}. Ya puedes descargar.` : `Registrado con ID ${id}. Ya puedes descargar.`);
    } catch (err) {
      setStatus(err.message === 'Failed to fetch' ? 'No hay conexión con el servidor; no se genera ninguna imagen.' : err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
}
