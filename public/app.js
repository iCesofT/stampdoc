import { initMarkScreen } from './mark.js';
import { MODE } from './config.js';

const screens = { mark: document.getElementById('mark'), registry: document.getElementById('registry') };
const full = MODE === 'full';
const registry = full ? (await import('./registry.js')).initRegistryScreen(screens.registry) : null;
initMarkScreen(screens.mark);

function show(tab) {
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('active', b.dataset.tab === tab);
  for (const [name, el] of Object.entries(screens)) el.hidden = name !== tab;
  if (tab === 'registry') registry?.refresh();
}

for (const btn of document.querySelectorAll('nav button')) {
  btn.addEventListener('click', () => { location.hash = btn.dataset.tab === 'registry' ? 'registro' : ''; });
}
if (!full) document.querySelector('nav')?.remove();
const fromHash = () => show(full && location.hash === '#registro' ? 'registry' : 'mark');
window.addEventListener('hashchange', fromHash);
fromHash();
