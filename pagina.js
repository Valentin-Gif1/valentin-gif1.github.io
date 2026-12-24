'use strict';
// Todo lo que se carga en las pruebas vive en estas variables: no se guarda ni se envía.
const $ = s => document.querySelector(s);
const plata = n => '$ ' + n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
function crear(tag, texto, clase) {
  const e = document.createElement(tag);
  if (texto != null) e.textContent = texto; // textContent: lo que escribe el visitante nunca se interpreta como HTML
  if (clase) e.className = clase;
  return e;
}

// ---------- Comprobantes de ejemplo ----------
const CASOS = {
  mancha: {
    foto: 'recibo-manchado', alt: 'Recibo de ejemplo con una mancha sobre el importe.', sello: 'A confirmar',
    datos: [['Cliente', 'Kiosco La Esquina'], ['Factura', '0002-00000298'], ['Importe', 'No se lee', 1]],
    texto: '¿Cuánto pagó Kiosco La Esquina el 18/12? El recibo es el R-0452.'
  },
  suma: {
    foto: 'factura-no-cierra', alt: 'Factura de ejemplo en la que el neto más el IVA no da el total.', sello: 'A confirmar',
    datos: [['Neto más IVA', '$ 225.060'], ['Total impreso', '$ 252.060', 1]],
    texto: '¿El total correcto es $ 225.060 o $ 252.060? Pueden ser dígitos invertidos.'
  },
  repetida: {
    foto: 'factura-repetida', alt: 'Foto de una factura de ejemplo que ya había llegado en PDF.', sello: 'Duplicado',
    datos: [['Proveedor', 'Química Andina'], ['Factura', '0003-00001842'], ['Total', '$ 629.200']],
    texto: 'La misma factura había llegado en PDF. Se suma una sola vez.'
  }
};
function mostrarCaso(k) {
  const c = CASOS[k], dl = crear('dl');
  document.querySelectorAll('[data-caso]').forEach(b => b.setAttribute('aria-pressed', b.dataset.caso === k));
  $('#caso-foto').src = `img/${c.foto}.webp`;
  $('#caso-foto').alt = c.alt;
  c.datos.forEach(([t, d, mal]) => dl.append(crear('dt', t), crear('dd', d, mal ? 'mal' : '')));
  $('#caso-texto').replaceChildren(dl, crear('p', c.sello, 'sello'), crear('p', c.texto));
}
document.querySelectorAll('[data-caso]').forEach(b => b.addEventListener('click', () => mostrarCaso(b.dataset.caso)));
mostrarCaso('mancha');

// ---------- Solapas ----------
const solapas = [...document.querySelectorAll('[role=tab]')];
const chica = matchMedia('(max-width: 44rem)');
function cargarMarco() { // la app se carga recién cuando hace falta
  const m = $('#marco');
  if (!chica.matches && !m.getAttribute('src')) m.src = 'lavadero/index.html';
}
function abrir(nombre, foco) {
  solapas.forEach(s => {
    const si = s.id === 's-' + nombre;
    s.setAttribute('aria-selected', si);
    s.tabIndex = si ? 0 : -1;
    $('#' + s.getAttribute('aria-controls')).hidden = !si;
    if (si && foco) s.focus();
  });
  if (nombre === 'lavadero') cargarMarco();
}
solapas.forEach((s, i) => {
  s.addEventListener('click', () => abrir(s.id.slice(2)));
  s.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); abrir(solapas[(i + d + solapas.length) % solapas.length].id.slice(2), true); }
  });
});
document.querySelectorAll('[data-abrir]').forEach(a => a.addEventListener('click', () => abrir(a.dataset.abrir)));
new IntersectionObserver((v, o) => {
  if (v[0].isIntersecting) { o.disconnect(); if (!$('#p-lavadero').hidden) cargarMarco(); }
}, { rootMargin: '400px' }).observe($('#probar'));
chica.addEventListener('change', () => { if (!$('#p-lavadero').hidden) cargarMarco(); });

// ---------- Prueba de comprobantes ----------
let comprobantes = [];
// Acepta 1500, 1.500, 1.500,50 y 1500.50. Vacío = null, inválido = NaN.
function leerImporte(t) {
  t = t.replace(/[\s$]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}
const clave = t => t.trim().toLowerCase().replace(/\s+/g, ' ');
function controlar(c, anteriores) {
  if (anteriores.some(a => a.tipo === c.tipo && clave(a.quien) === clave(c.quien) && clave(a.numero) === clave(c.numero)))
    return { estado: 'repetido', nota: 'Esta factura ya estaba cargada. No se suma de nuevo.' };
  if (c.total === null) return { estado: 'duda', nota: `Falta el total. ¿De cuánto es la factura de ${c.quien}?` };
  if (c.neto === null || c.iva === null) return { estado: 'duda', nota: 'Falta el neto o el IVA, así que no se puede controlar el total.' };
  const suma = Math.round((c.neto + c.iva) * 100) / 100;
  if (Math.abs(suma - c.total) > 0.01) return { estado: 'duda', nota: `Neto más IVA da ${plata(suma)}, pero el total dice ${plata(c.total)}. ¿Cuál es el correcto?` };
  return { estado: 'bien', nota: 'Los importes cierran.' };
}
function dibujarComprobantes() {
  const suma = t => comprobantes.filter(c => c.tipo === t && c.estado === 'bien').reduce((s, c) => s + c.total, 0);
  $('#t-cobrar').textContent = plata(suma('venta'));
  $('#t-pagar').textContent = plata(suma('compra'));
  $('#vaciar').hidden = !comprobantes.length;
  const titulo = { bien: 'Sumada', duda: 'A confirmar, no se suma', repetido: 'Duplicada, no se suma' };
  $('#lista-comp').replaceChildren(...(comprobantes.length ? comprobantes.map(c => {
    const li = crear('li', null, c.estado);
    li.append(crear('b', `${c.quien}, factura ${c.numero}`), crear('span', `${titulo[c.estado]}. ${c.nota}`));
    return li;
  }) : [crear('li', 'Todavía no cargaste ningún comprobante.', 'vacia')]));
}
$('#f-comp').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, c = { tipo: f.tipo.value, quien: f.quien.value.trim(), numero: f.numero.value.trim() };
  const fallar = (campo, txt) => { $('#f-aviso').textContent = txt; campo.focus(); };
  if (!c.quien) return fallar(f.quien, 'Escribí un cliente o proveedor. Puede ser inventado.');
  if (!c.numero) return fallar(f.numero, 'Escribí un número de factura. Sirve para detectar repetidas.');
  for (const k of ['neto', 'iva', 'total']) {
    c[k] = leerImporte(f[k].value);
    if (Number.isNaN(c[k])) return fallar(f[k], 'Escribí el importe solo con números, por ejemplo 1500 o 1.500,50.');
  }
  Object.assign(c, controlar(c, comprobantes));
  comprobantes.push(c);
  $('#f-aviso').textContent = '';
  dibujarComprobantes();
  e.target.reset();
  f.tipo.value = c.tipo;
  f.quien.focus();
});
$('#vaciar').addEventListener('click', () => { comprobantes = []; dibujarComprobantes(); });
$('#f-comp').reset();
dibujarComprobantes();

// ---------- Prueba del bot ----------
const charla = $('#charla');
function decir(texto, pasos, clase) {
  const d = crear('div', texto, clase);
  if (pasos) { const ol = crear('ol'); pasos.forEach(p => ol.append(crear('li', p))); d.append(ol); }
  charla.append(d);
  charla.scrollTop = charla.scrollHeight;
}
function ofrecer(lista) {
  $('#opciones').replaceChildren(...lista.map(([texto, seguir]) => {
    const b = crear('button', texto);
    b.type = 'button';
    b.addEventListener('click', () => {
      decir(texto, null, 'yo');
      seguir();
      $('#opciones button').focus({ preventScroll: true });
    });
    return b;
  }));
}
const otraVez = () => ofrecer([['Hacer otra consulta', () => { charla.replaceChildren(); empezar(); }]]);
function escalar() {
  decir('Acá el bot original abre un ticket y lo deja registrado para un técnico. En esta prueba no se registra nada.');
  otraVez();
}
function empezar() {
  decir('Hola, soy el asistente de soporte. ¿Con qué tenés el problema?');
  const cats = [...new Set(PROBLEMAS.map(p => p.categoria))];
  ofrecer([...cats.map(c => [c, () => elegir(c)]), ['No está en la lista', escalar]]);
}
function elegir(cat) {
  decir('¿Cuál de estos se parece más?');
  ofrecer([...PROBLEMAS.filter(p => p.categoria === cat).map(p => [p.descripcion, () => resolver(p)]), ['Mi problema es diferente', escalar]]);
}
function resolver(p) {
  if (p.escalar) {
    decir('Este problema necesita un técnico. Mientras tanto, podés intentar esto:', p.pasos);
    return escalar();
  }
  decir('Probá estos pasos, en orden:', p.pasos);
  decir('¿Se resolvió?');
  ofrecer([['Sí', () => { decir('Listo, el caso queda resuelto.'); otraVez(); }], ['No', escalar]]);
}
empezar();
