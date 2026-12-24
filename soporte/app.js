// La demo se activa con ?demo en la dirección o con <html data-demo> en una copia estática.
const DEMO = new URLSearchParams(location.search).has('demo') || 'demo' in document.documentElement.dataset;
const { api } = await import(DEMO ? './memoria.js' : './api.js');

const $ = selector => document.querySelector(selector);
const contenido = $('#contenido');
const ESTADOS = { ABIERTO: 'Abierto', EN_CURSO: 'En curso', RESUELTO: 'Resuelto' };
const PRIORIDADES = { ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' };

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fecha = f => new Date(f).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
const o = (valor, sufijo = '') => valor === null ? 'Sin datos' : valor.toLocaleString('es-AR') + sufijo;

let temporizador;
function mensaje(texto, error = false) {
  const m = $('#mensaje');
  m.textContent = texto;
  m.className = error ? 'error' : '';
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { m.textContent = ''; }, error ? 6000 : 3000);
}

// ---------- Asistente ----------
const chat = { id: null, lineas: [], opciones: [], fin: false };

async function iniciarChat() {
  const r = await api.iniciarChat();
  Object.assign(chat, { id: r.id, lineas: r.mensajes.map(texto => ({ texto })), opciones: [], fin: false });
}
async function enviar(texto) {
  const r = await api.continuarChat(chat.id, texto);
  chat.lineas.push({ texto, propia: true }, ...r.mensajes.map(m => ({ texto: m })));
  chat.opciones = r.opciones;
  chat.fin = r.fin;
  await mostrar();
  $('#final').scrollIntoView({ block: 'nearest' });
  $('.escribir input')?.focus({ preventScroll: true });
}

// ---------- Pantallas ----------
let filtro = '';
const pantallas = {
  async asistente() {
    if (!chat.id) await iniciarChat();
    return `<section class="chat">
      <h2>Asistente de soporte</h2>
      <div aria-live="polite">${chat.lineas.map(l => `<p class="linea${l.propia ? ' propia' : ''}">${esc(l.texto)}</p>`).join('')}</div>
      <div class="opciones">${chat.opciones.map(t => `<button data-opcion="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      ${chat.fin
        ? '<div class="opciones"><button class="principal" data-nueva>Nueva consulta</button><button data-ir="tickets">Ver tickets</button></div>'
        : `<form class="escribir" data-form="chat"><input name="texto" maxlength="500" required autocomplete="off" aria-label="Su respuesta" placeholder="Escriba su respuesta">
           <button class="principal">Enviar</button></form>`}
      <div id="final"></div>
    </section>`;
  },

  async tickets() {
    const lista = await api.tickets(filtro);
    return `
      <div class="barra"><h2>Tickets</h2>
        <select id="filtro" aria-label="Filtrar por estado"><option value="">Todos los estados</option>
          ${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="tabla">${lista.length ? `<table>
        <thead><tr><th class="num">N.º</th><th>Problema</th><th>Solicitante</th><th>Prioridad</th><th>Estado</th><th>Vencimiento</th><th></th></tr></thead>
        <tbody>${lista.map(t => `<tr>
          <td class="num">${t.id}</td>
          <td class="detalle">${esc(t.detalle)}<br><span class="gris">${esc(t.categoria)}</span></td>
          <td>${esc(t.nombre)}<br><span class="gris">${esc(t.sector)}</span></td>
          <td class="${t.prioridad}">${PRIORIDADES[t.prioridad]}</td>
          <td>${ESTADOS[t.estado]}</td>
          <td class="${t.vencido ? 'vencido' : ''}">${t.resuelto_por_bot ? '' : fecha(t.vence_en) + (t.vencido ? ' (fuera de plazo)' : '')}</td>
          <td><button data-ir="ticket/${t.id}">Ver</button></td></tr>`).join('')}</tbody></table>`
        : `<p class="vacio">${filtro ? 'No hay tickets en ese estado.' : 'No hay tickets registrados. Se generan desde el asistente.'}</p>`}</div>`;
  },

  async ticket(id) {
    const t = await api.ticket(Number(id));
    const dato = (titulo, valor, clase = '') => `<div><dt>${titulo}</dt><dd class="${clase}">${valor}</dd></div>`;
    return `
      <div class="barra"><h2>Ticket ${t.id}</h2><button data-ir="tickets">Volver</button></div>
      <p>${esc(t.detalle)}</p>
      <dl class="datos">
        ${dato('Solicitante', `${esc(t.nombre)}, ${esc(t.sector)}`)}
        ${dato('Categoría', esc(t.categoria))}
        ${dato('Prioridad', PRIORIDADES[t.prioridad], t.prioridad)}
        ${dato('Estado', ESTADOS[t.estado])}
        ${dato('Técnico', t.tecnico ? esc(t.tecnico) : t.resuelto_por_bot ? 'No fue necesario' : 'Sin asignar')}
        ${t.resuelto_por_bot ? '' : dato('Vencimiento', fecha(t.vence_en), t.vencido ? 'vencido' : '')}
      </dl>
      ${t.estado === 'ABIERTO' ? accion(t.id, 'tomar', 'Técnico responsable', 'Tomar ticket', 60, true) : ''}
      ${t.estado === 'EN_CURSO' ? accion(t.id, 'resolver', 'Solución aplicada', 'Marcar como resuelto', 500, true) : ''}
      ${t.estado !== 'RESUELTO' ? accion(t.id, 'anotar', 'Nota interna', 'Agregar nota', 500, false) : ''}
      <h3>Seguimiento</h3>
      <ul class="eventos">${t.eventos.map(e => `<li>${esc(e.texto)}<small>${fecha(e.creado_en)}</small></li>`).join('')}</ul>`;
  },

  async metricas() {
    const m = await api.metricas();
    const dato = (titulo, valor) => `<div><dt>${titulo}</dt><dd>${valor}</dd></div>`;
    return `
      <h2>Métricas</h2>
      <dl class="datos metricas">
        ${dato('Casos registrados', m.total)}
        ${dato('Resueltos por el asistente', m.resueltos_por_bot)}
        ${dato('Pendientes', m.pendientes)}
        ${dato('Pendientes fuera de plazo', m.vencidos)}
        ${dato('Resolución promedio', o(m.horas_promedio, ' h'))}
        ${dato('Resueltos en plazo', o(m.porcentaje_en_plazo, ' %'))}
      </dl>
      <p class="gris">El promedio y el plazo consideran solo los casos resueltos por un técnico.</p>
      <h3>Casos por categoría</h3>
      <div class="tabla">${m.categorias.length ? `<table>
        <thead><tr><th>Categoría</th><th class="num">Casos</th><th class="num">Resueltos por el asistente</th></tr></thead>
        <tbody>${m.categorias.map(c => `<tr><td>${esc(c.categoria)}</td><td class="num">${c.tickets}</td><td class="num">${c.resueltos_por_bot}</td></tr>`).join('')}</tbody></table>`
        : '<p class="vacio">No hay casos registrados.</p>'}</div>`;
  }
};

const accion = (id, nombre, etiqueta, boton, maximo, principal) => `
  <form class="gestion" data-form="${nombre}" data-id="${id}">
    <label>${etiqueta}<input name="texto" minlength="2" maxlength="${maximo}" required autocomplete="off"></label>
    <button${principal ? ' class="principal"' : ''}>${boton}</button>
  </form>`;

let turno = 0;
async function mostrar() {
  const [nombre, id] = location.hash.slice(1).split('/');
  const pantalla = Object.hasOwn(pantallas, nombre) ? nombre : 'asistente';
  const seccion = pantalla === 'ticket' ? 'tickets' : pantalla;
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('activo', a.hash === '#' + seccion));
  const actual = ++turno;
  let html;
  try {
    html = await pantallas[pantalla](id);
  } catch (e) {
    html = `<div class="tabla"><p class="vacio">${esc(e.message)}</p></div>`;
  }
  if (actual === turno) contenido.innerHTML = html; // si no, mientras cargaba se abrió otra pantalla
}

/** Ejecuta un cambio con el botón bloqueado, para que un doble clic no lo repita. */
async function hacer(boton, tarea, texto) {
  boton.disabled = true;
  try {
    await tarea();
    if (texto) mensaje(texto);
  } catch (e) {
    mensaje(e.message, true);
  } finally {
    boton.disabled = false;
  }
}

contenido.addEventListener('submit', e => {
  e.preventDefault();
  const { form, id } = e.target.dataset;
  const texto = new FormData(e.target).get('texto').trim();
  if (!texto) return;
  if (form === 'chat') hacer(e.submitter, () => enviar(texto));
  else hacer(e.submitter, async () => { await api[form](Number(id), texto); await mostrar(); }, 'Ticket actualizado');
});
contenido.addEventListener('change', e => {
  if (e.target.id === 'filtro') { filtro = e.target.value; mostrar(); }
});
contenido.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.opcion) hacer(b, () => enviar(b.dataset.opcion));
  if ('nueva' in b.dataset) hacer(b, async () => { await iniciarChat(); await mostrar(); });
  if (b.dataset.ir) location.hash = b.dataset.ir;
});

$('#avisoDemo').hidden = !DEMO;
window.addEventListener('hashchange', mostrar);
mostrar();
