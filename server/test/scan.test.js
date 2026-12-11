import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderCorners, fullQuad, outputSize, detectQuad, warpQuad } from '../../public/scan.js';
import cvModule from '@techstark/opencv-js';

const cv = cvModule instanceof Promise
  ? await cvModule
  : cvModule.Mat ? cvModule : await new Promise((r) => { cvModule.onRuntimeInitialized = () => r(cvModule); });

// Imagen RGBA sintética: fondo gris oscuro y un cuadrilátero claro relleno.
function synth(w, h, quad) {
  const data = new Uint8ClampedArray(w * h * 4);
  const inside = (x, y) => {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = quad[i], b = quad[(i + 1) % 4];
      const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      if (cross !== 0) { if (sign && Math.sign(cross) !== sign) return false; sign = Math.sign(cross); }
    }
    return true;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = inside(x, y) ? 235 : 40;
    data.set([v, v, v, 255], (y * w + x) * 4);
  }
  return { data, width: w, height: h };
}
const near = (p, q, tol) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;

test('orderCorners devuelve tl, tr, br, bl sea cual sea el orden de entrada', () => {
  const [tl, tr, br, bl] = [{ x: 10, y: 10 }, { x: 90, y: 20 }, { x: 80, y: 70 }, { x: 5, y: 60 }];
  assert.deepEqual(orderCorners([br, tl, bl, tr]), [tl, tr, br, bl]);
});

test('fullQuad cubre toda la imagen', () => {
  assert.deepEqual(fullQuad(400, 300), [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]);
});

test('outputSize usa los lados más largos y respeta maxSide', () => {
  const q = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 50 }];
  assert.deepEqual(outputSize(q, 3000), { width: 100, height: 60 });
  const big = fullQuad(6000, 3000);
  assert.deepEqual(outputSize(big, 3000), { width: 3000, height: 1500 });
});

test('detectQuad encuentra un documento inclinado', () => {
  const quad = [{ x: 90, y: 60 }, { x: 520, y: 90 }, { x: 490, y: 340 }, { x: 70, y: 300 }];
  const found = detectQuad(cv, synth(600, 400, quad));
  assert.ok(found, 'debe detectar el documento');
  quad.forEach((p, i) => assert.ok(near(found[i], p, 12), `esquina ${i}: ${JSON.stringify(found[i])}`));
});

test('detectQuad devuelve null si no hay documento', () => {
  const flat = { data: new Uint8ClampedArray(300 * 200 * 4).fill(120), width: 300, height: 200 };
  assert.equal(detectQuad(cv, flat), null);
});

test('warpQuad endereza el cuadrilátero a un rectángulo del tamaño esperado', () => {
  const quad = [{ x: 90, y: 60 }, { x: 520, y: 90 }, { x: 490, y: 340 }, { x: 70, y: 300 }];
  const out = warpQuad(cv, synth(600, 400, quad), quad, 3000);
  const exp = outputSize(quad, 3000);
  assert.equal(out.width, exp.width);
  assert.equal(out.height, exp.height);
  // el centro es documento (claro) y el resultado no es un fondo oscuro
  const mid = ((out.height >> 1) * out.width + (out.width >> 1)) * 4;
  assert.ok(out.data[mid] > 200);
  // las esquinas interiores también son claras: no queda fondo dentro
  const corner = (4 * out.width + 4) * 4;
  assert.ok(out.data[corner] > 200);
});
