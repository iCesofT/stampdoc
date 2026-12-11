const ANGLE = (-25 * Math.PI) / 180;
export const COLORS = { red: '190,20,20', blue: '20,60,190', green: '20,120,50', black: '20,20,20', gray: '110,110,110' };
export const DEFAULT_COLOR = 'red';
const rgba = (color, a) => `rgba(${COLORS[color] || COLORS[DEFAULT_COLOR]},${a})`;

export const DEFAULT_SIZE = 3;
const FACTORS = [0.5, 0.75, 1, 1.4, 2];
// Tamaño 1-5 -> multiplicador sobre las medidas base; fuera de rango se acota.
export const sizeFactor = (size = DEFAULT_SIZE) => FACTORS[Math.min(5, Math.max(1, Math.round(size))) - 1];

export function formatDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export const watermarkLine = ({ text, date, id }) => `${text} · ${date} · ${id}`;

// Rejilla que desborda el lienzo por todos lados para que, al rotarla, siga cubriéndolo entero.
export function tilePositions(w, h, stepX, stepY = stepX) {
  const d = Math.ceil(Math.hypot(w, h));
  const out = [];
  for (let y = -d; y <= h + d; y += stepY) {
    const row = Math.round((y + d) / stepY);
    for (let x = -d - (row % 2 ? stepX / 2 : 0); x <= w + d; x += stepX) out.push({ x, y });
  }
  return out;
}

function text(ctx, s, x, y, size, alpha, color) {
  ctx.font = `700 ${size}px Arial, sans-serif`;
  ctx.lineWidth = Math.max(1, size / 12);
  ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.8})`;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = rgba(color, alpha);
  ctx.fillText(s, x, y);
}

function centered(ctx, w, h, lines, size, alpha, color) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ANGLE);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => text(ctx, l, 0, (i - (lines.length - 1) / 2) * size * 1.3, size, alpha, color));
  ctx.restore();
}

// Texto de la banda en el color elegido; el fondo es claro u oscuro según la luminancia para que siempre contraste.
function band(ctx, w, h, date, id, bh, color) {
  const [r, g, b] = (COLORS[color] || COLORS[DEFAULT_COLOR]).split(',').map(Number);
  const light = 0.299 * r + 0.587 * g + 0.114 * b < 140;
  ctx.fillStyle = light ? 'rgba(255,255,255,0.88)' : 'rgba(20,20,20,0.88)';
  ctx.fillRect(0, h - bh, w, bh);
  ctx.fillStyle = rgba(color, 1);
  ctx.font = `700 ${bh * 0.55}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${date} · ID ${id}`, w / 2, h - bh / 2);
}

// El identificador solo aparece en la banda inferior (junto a la fecha), nunca en el cuerpo de la marca.
export function drawWatermark(ctx, w, h, o) {
  const base = Math.min(w, h) * sizeFactor(o.size);
  ctx.save();
  centered(ctx, w, h, [o.text, o.date], base * 0.05, 0.6, o.color);
  band(ctx, w, h, o.date, o.id, base * 0.05, o.color);
  ctx.restore();
}
