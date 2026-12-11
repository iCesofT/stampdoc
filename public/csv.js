const HEADER = ['id', 'createdAt', 'recipient', 'reason', 'watermarkText', 'style', 'imageCount', 'fileNames'];

// Prefijo ' para que Excel no interprete la celda como fórmula.
const cell = (v) => {
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
};

export function toCsv(envios) {
  const rows = envios.map((e) => HEADER.map((h) => cell(h === 'fileNames' ? e.fileNames.join(' | ') : e[h])).join(','));
  return [HEADER.join(','), ...rows].join('\n') + '\n';
}
