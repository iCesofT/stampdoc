// Geometría y visión del recorte. `cv` (OpenCV.js) se inyecta para poder probarlo en Node;
// las imágenes viajan como { data: Uint8ClampedArray RGBA, width, height } (forma de ImageData).

const DETECT_SIDE = 800; // se detecta sobre una copia reducida: más rápido y menos ruido
const MIN_AREA = 0.15; // un documento ocupa al menos el 15 % de la foto

export const fullQuad = (w, h) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];

// Devuelve [arriba-izq, arriba-der, abajo-der, abajo-izq].
export function orderCorners(pts) {
  const by = (f, dir) => pts.reduce((a, b) => (dir * f(b) < dir * f(a) ? b : a));
  const sum = (p) => p.x + p.y;
  const diff = (p) => p.y - p.x;
  return [by(sum, 1), by(diff, 1), by(sum, -1), by(diff, -1)];
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function outputSize(quad, maxSide) {
  const [tl, tr, br, bl] = quad;
  const w = Math.max(dist(tl, tr), dist(bl, br));
  const h = Math.max(dist(tl, bl), dist(tr, br));
  const k = Math.min(1, maxSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

function toMat(cv, img) {
  const m = new cv.Mat(img.height, img.width, cv.CV_8UC4);
  m.data.set(img.data);
  return m;
}

// Busca el contorno de 4 lados más grande. Devuelve las esquinas ordenadas o null.
export function detectQuad(cv, img) {
  const trash = [];
  const mat = (m) => (trash.push(m), m);
  try {
    let src = mat(toMat(cv, img));
    const k = Math.min(1, DETECT_SIDE / Math.max(img.width, img.height));
    if (k < 1) {
      const small = mat(new cv.Mat());
      cv.resize(src, small, new cv.Size(Math.round(img.width * k), Math.round(img.height * k)), 0, 0, cv.INTER_AREA);
      src = small;
    }
    const gray = mat(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    const edges = mat(new cv.Mat());
    cv.Canny(gray, edges, 50, 150);
    cv.dilate(edges, edges, mat(cv.Mat.ones(3, 3, cv.CV_8U)));
    const contours = mat(new cv.MatVector());
    cv.findContours(edges, contours, mat(new cv.Mat()), cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

    let best = null;
    let bestArea = src.rows * src.cols * MIN_AREA;
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const area = cv.contourArea(c);
      if (area > bestArea) {
        // El casco convexo absorbe entrantes (cabeceras de otro color, esquinas redondeadas).
        const hull = new cv.Mat();
        cv.convexHull(c, hull, false, true);
        const approx = new cv.Mat();
        cv.approxPolyDP(hull, approx, 0.02 * cv.arcLength(hull, true), true);
        hull.delete();
        if (approx.rows === 4) {
          best = Array.from({ length: 4 }, (_, j) => ({ x: approx.data32S[j * 2] / k, y: approx.data32S[j * 2 + 1] / k }));
          bestArea = area;
        }
        approx.delete();
      }
      c.delete();
    }
    return best && orderCorners(best);
  } finally {
    trash.forEach((m) => m.delete());
  }
}

// Endereza el cuadrilátero a un rectángulo (corrección de perspectiva).
export function warpQuad(cv, img, quad, maxSide) {
  const { width, height } = outputSize(quad, maxSide);
  const src = toMat(cv, img);
  const dst = new cv.Mat();
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, quad.flatMap((p) => [p.x, p.y]));
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height]);
  const m = cv.getPerspectiveTransform(from, to);
  try {
    cv.warpPerspective(src, dst, m, new cv.Size(width, height), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    return { data: new Uint8ClampedArray(dst.data), width, height };
  } finally {
    [src, dst, from, to, m].forEach((x) => x.delete());
  }
}
