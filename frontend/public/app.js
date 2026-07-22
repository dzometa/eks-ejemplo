'use strict';

const token = localStorage.getItem('token');

// Sin token -> volver al login.
if (!token) {
  window.location.href = 'index.html';
}

document.getElementById('user-email').textContent =
  localStorage.getItem('userEmail') || '';

document.getElementById('logout').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('userEmail');
  window.location.href = 'index.html';
});

const authHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
};

// Si el token expiró, la API responde 401 -> cerrar sesión.
function handleUnauthorized(res) {
  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
    return true;
  }
  return false;
}

function fmtFecha(iso) {
  try {
    return new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

async function cargarClientes() {
  const body = document.getElementById('clientes-body');
  try {
    const res = await fetch('/api/clientes', { headers: authHeaders });
    if (handleUnauthorized(res)) return;
    const clientes = await res.json();

    if (!clientes.length) {
      body.innerHTML = '<tr><td colspan="6" class="muted">Aún no hay clientes.</td></tr>';
      return;
    }

    body.innerHTML = clientes.map((c) => `
      <tr>
        <td>${escapeHtml(c.nombre)}</td>
        <td>${escapeHtml(c.email)}</td>
        <td>${escapeHtml(c.telefono || '—')}</td>
        <td>${escapeHtml(c.empresa || '—')}</td>
        <td>${fmtFecha(c.creado_en)}</td>
        <td><button class="danger" data-id="${c.id}">Eliminar</button></td>
      </tr>
    `).join('');

    body.querySelectorAll('button[data-id]').forEach((btn) => {
      btn.addEventListener('click', () => eliminarCliente(btn.dataset.id));
    });
  } catch (err) {
    body.innerHTML = `<tr><td colspan="6" class="error">Error: ${escapeHtml(err.message)}</td></tr>`;
  }
}

async function eliminarCliente(id) {
  if (!confirm('¿Eliminar este cliente?')) return;
  const res = await fetch(`/api/clientes/${id}`, { method: 'DELETE', headers: authHeaders });
  if (handleUnauthorized(res)) return;
  cargarClientes();
}

document.getElementById('cliente-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('form-error');
  errorEl.textContent = '';

  const payload = {
    nombre: document.getElementById('nombre').value,
    email: document.getElementById('email').value,
    telefono: document.getElementById('telefono').value,
    empresa: document.getElementById('empresa').value,
  };

  try {
    const res = await fetch('/api/clientes', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(payload),
    });
    if (handleUnauthorized(res)) return;
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo guardar');

    e.target.reset();
    cargarClientes();
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

cargarClientes();
