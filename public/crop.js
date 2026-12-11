const HIT = 28; // radio táctil en px de canvas
const MAX_W = 720;

// Editor de cuadrilátero: imagen + 4 esquinas arrastrables (ratón y táctil).
// El cuadrilátero va en coordenadas del bitmap original; el canvas solo lo escala.
export function createCropEditor(canvas, onChange = () => {}) {
  let bitmap = null;
  let quad = null;
  let scale = 1;
  let drag = -1;

  canvas.style.touchAction = 'none';

  function draw() {
    if (!bitmap) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pts = quad.map((p) => ({ x: p.x * scale, y: p.y * scale }));
    const path = new Path2D();
    pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
    path.closePath();
    // Oscurece lo que queda fuera del documento.
    const outside = new Path2D();
    outside.rect(0, 0, canvas.width, canvas.height);
    outside.addPath(path);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fill(outside, 'evenodd');
    ctx.lineWidth = 2;
    const css = getComputedStyle(document.documentElement);
    ctx.strokeStyle = css.getPropertyValue('--verde-azulado');
    ctx.stroke(path);
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = css.getPropertyValue('--blanco');
      ctx.fill();
      ctx.stroke();
    }
  }

  function toImage(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width / scale,
      y: ((e.clientY - r.top) * canvas.height) / r.height / scale,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!bitmap) return;
    const p = toImage(e);
    const k = (HIT * canvas.width) / canvas.getBoundingClientRect().width / scale;
    let best = -1;
    let bestD = k;
    quad.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= bestD) { best = i; bestD = d; }
    });
    if (best < 0) return;
    drag = best;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (drag < 0) return;
    const p = toImage(e);
    quad[drag] = { x: Math.min(bitmap.width, Math.max(0, p.x)), y: Math.min(bitmap.height, Math.max(0, p.y)) };
    draw();
  });

  const end = () => {
    if (drag < 0) return;
    drag = -1;
    onChange(quad);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  return {
    setImage(img, q) {
      bitmap = img;
      scale = Math.min(1, MAX_W / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      quad = q.map((p) => ({ ...p }));
      draw();
    },
    setQuad(q) {
      quad = q.map((p) => ({ ...p }));
      draw();
      onChange(quad);
    },
    getQuad: () => quad.map((p) => ({ ...p })),
  };
}
