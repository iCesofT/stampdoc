export function initRegistryScreen(root) {
  const $ = (id) => root.querySelector(`#${id}`);
  const state = { q: '', page: 1, pageSize: 10, pages: 1 };
  let timer;

  const setStatus = (msg, error = false) => {
    $('registry-status').textContent = msg;
    $('registry-status').classList.toggle('error', error);
  };

  async function api(path, init) {
    const res = await fetch(path, init);
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return res.status === 204 ? null : res.json();
  }

  async function refresh() {
    try {
      const qs = new URLSearchParams({ q: state.q, page: state.page, pageSize: state.pageSize });
      const { items, total } = await api(`/api/envios?${qs}`);
      state.pages = Math.max(1, Math.ceil(total / state.pageSize));
      if (state.page > state.pages) {
        state.page = state.pages;
        return refresh();
      }
      render(items);
      $('page-info').textContent = `Página ${state.page} de ${state.pages} · ${total} registros`;
      $('prev').disabled = state.page <= 1;
      $('next').disabled = state.page >= state.pages;
      setStatus('');
    } catch (err) {
      setStatus(`No se pudo cargar el registro (${err.message}).`, true);
    }
  }

  function cell(text) {
    const td = document.createElement('td');
    td.textContent = text;
    return td;
  }

  function render(items) {
    const rows = items.map((e) => {
      const tr = document.createElement('tr');
      tr.append(cell(e.id), cell(new Date(e.createdAt).toLocaleString('es-ES')), cell(e.recipient), cell(e.reason), cell(e.imageCount));
      const actions = document.createElement('td');
      actions.className = 'actions';
      const edit = document.createElement('button');
      edit.textContent = 'Editar';
      edit.addEventListener('click', () => editRow(tr, e));
      const del = document.createElement('button');
      del.textContent = 'Borrar';
      del.className = 'danger';
      del.addEventListener('click', () => remove(e));
      actions.append(edit, del);
      tr.append(actions);
      return tr;
    });
    $('rows').replaceChildren(...rows);
  }

  function editRow(tr, e) {
    const mkInput = (value) => Object.assign(document.createElement('input'), { value, maxLength: 200 });
    const recipient = mkInput(e.recipient);
    const reason = mkInput(e.reason);
    const tds = tr.children;
    tds[2].replaceChildren(recipient);
    tds[3].replaceChildren(reason);
    const save = document.createElement('button');
    save.textContent = 'Guardar';
    save.addEventListener('click', async () => {
      try {
        await api(`/api/envios/${encodeURIComponent(e.id)}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ recipient: recipient.value, reason: reason.value }),
        });
        refresh();
      } catch (err) {
        setStatus(`No se pudo guardar (${err.message}). Destinatario y motivo no pueden estar vacíos.`, true);
      }
    });
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', refresh);
    tds[5].replaceChildren(save, cancel);
  }

  async function remove(e) {
    if (!confirm(`¿Borrar el registro ${e.id} (${e.recipient})? No se puede deshacer.`)) return;
    try {
      await api(`/api/envios/${encodeURIComponent(e.id)}`, { method: 'DELETE' });
      refresh();
    } catch (err) {
      setStatus(`No se pudo borrar (${err.message}).`, true);
    }
  }

  $('search').addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = ev.target.value.trim();
      state.page = 1;
      refresh();
    }, 250);
  });
  $('page-size').addEventListener('change', (ev) => {
    state.pageSize = Number(ev.target.value);
    state.page = 1;
    refresh();
  });
  $('prev').addEventListener('click', () => { state.page--; refresh(); });
  $('next').addEventListener('click', () => { state.page++; refresh(); });

  return { refresh };
}
