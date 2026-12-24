'use strict';
// Todo lo que se carga en las pruebas vive en estas variables: no se guarda ni se envía.
const $ = s => document.querySelector(s);
const plata = n => '$\u00a0' + n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
function crear(tag, texto, clase) {
  const e = document.createElement(tag);
  if (texto != null) e.textContent = texto; // textContent: lo que escribe el visitante nunca se interpreta como HTML
  if (clase) e.className = clase;
  return e;
}

// ---------- Comprobantes de ejemplo (datos inventados) ----------
const CASOS = {
  suma: {
    tipo: 'Factura', letra: 'A', emisor: 'Envases del Plata', numero: '0001-00000912', fecha: '15/12/2026', receptor: 'Distribuidora Los Aromos',
    filas: [['Bidón vacío 5 L, 300 unidades', '$ 126.000'], ['Gatillo pulverizador, 120 unidades', '$ 60.000']],
    cierre: [['Neto gravado', '$ 186.000'], ['IVA 21 %', '$ 39.060'], ['Total', '$ 252.060', 'marcado']],
    sello: 'A confirmar', titulo: 'El total no coincide',
    texto: 'El neto más el IVA suma $\u00a0225.060, pero el documento indica $\u00a0252.060. El importe no se registra hasta confirmar cuál es el correcto.'
  },
  ilegible: {
    tipo: 'Recibo', letra: 'X', emisor: 'Distribuidora Los Aromos', numero: 'R-0452', fecha: '18/12/2026', receptor: 'Kiosco La Esquina',
    filas: [['Pago de la factura 0002-00000298', ''], ['Forma de pago', 'Efectivo']],
    cierre: [['Importe', '$ 000.000', 'borroso']],
    sello: 'A confirmar', titulo: 'El importe no se puede leer',
    texto: 'El sistema no estima el valor. Solicita el importe cobrado y mantiene la deuda sin cambios hasta recibir la respuesta.'
  },
  repetida: {
    tipo: 'Factura', letra: 'A', emisor: 'Química Andina', numero: '0003-00001842', marcaNumero: true, fecha: '14/12/2026', receptor: 'Distribuidora Los Aromos',
    filas: [],
    cierre: [['Neto gravado', '$ 520.000'], ['IVA 21 %', '$ 109.200'], ['Total', '$ 629.200']],
    sello: 'Duplicada', titulo: 'La factura ya estaba registrada',
    texto: 'El mismo proveedor y número habían ingresado en otro archivo. El importe se suma una sola vez.'
  }
};
function mostrarCaso(k, recorrer) {
  const c = CASOS[k];
  document.querySelectorAll('[data-caso]').forEach(b => b.setAttribute('aria-pressed', b.dataset.caso === k));
  const cab = crear('div', null, 'doc-cab'), izq = crear('div'), der = crear('div');
  izq.append(crear('b', c.emisor), crear('span', `Para: ${c.receptor}`));
  const num = crear('span', `N.º ${c.numero}`);
  if (c.marcaNumero) num.className = 'marcado';
  der.append(crear('b', c.tipo), num, crear('span', `Fecha: ${c.fecha}`));
  cab.append(izq, crear('i', c.letra), der);
  const tabla = (filas, clase) => {
    const dl = crear('dl', null, clase);
    filas.forEach(([t, d, marca]) => {
      const dd = crear('dd'), v = crear('span', d, marca);
      if (marca === 'borroso') { v.setAttribute('aria-hidden', 'true'); dd.append(crear('span', 'Ilegible', 'oculto')); }
      dd.append(v);
      const f = crear('div'); f.append(crear('dt', t), dd); dl.append(f);
    });
    return dl;
  };
  $('#caso-documento').replaceChildren(cab, ...(c.filas.length ? [tabla(c.filas, 'doc-filas')] : []), tabla(c.cierre, 'doc-cierre'), crear('small', 'Documento de ejemplo con datos inventados, sin validez fiscal.'));
  $('#caso-texto').replaceChildren(crear('p', c.sello, 'sello'), crear('h3', c.titulo), crear('p', c.texto));
  if (recorrer) { const m = $('.caso'); m.classList.remove('corre'); void m.offsetWidth; m.classList.add('corre'); } // reinicia el recorrido
}
document.querySelectorAll('[data-caso]').forEach(b => b.addEventListener('click', () => mostrarCaso(b.dataset.caso, true)));
mostrarCaso('suma');

// ---------- Solapas ----------
const solapas = [...document.querySelectorAll('[role=tab]')];
const chica = matchMedia('(max-width: 44rem)');
function cargarMarco() { // cada app se carga recién cuando se abre su solapa
  const m = $('.mesa:not([hidden]) iframe');
  if (m && !chica.matches && !m.getAttribute('src')) m.src = m.dataset.src;
}
function abrir(nombre, foco) {
  solapas.forEach(s => {
    const si = s.id === 's-' + nombre;
    s.setAttribute('aria-selected', si);
    s.tabIndex = si ? 0 : -1;
    const mesa = $('#' + s.getAttribute('aria-controls'));
    mesa.classList.toggle('recien', si && mesa.hidden);
    mesa.hidden = !si;
    if (si && foco) s.focus();
  });
  cargarMarco();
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
  if (v[0].isIntersecting) { o.disconnect(); cargarMarco(); }
}, { rootMargin: '400px' }).observe($('#probar'));
chica.addEventListener('change', cargarMarco);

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
    return { estado: 'repetido', nota: 'La factura ya estaba registrada.' };
  if (c.total === null) return { estado: 'duda', nota: `Falta el total de la factura de ${c.quien}.` };
  if (c.neto === null || c.iva === null) return { estado: 'duda', nota: 'Falta el neto o el IVA para verificar el total.' };
  const suma = Math.round((c.neto + c.iva) * 100) / 100;
  if (Math.abs(suma - c.total) > 0.01) return { estado: 'duda', nota: `El neto más el IVA suma ${plata(suma)}, pero el total indica ${plata(c.total)}.` };
  return { estado: 'bien', nota: 'Los importes coinciden.' };
}
function dibujarComprobantes() {
  const suma = t => comprobantes.filter(c => c.tipo === t && c.estado === 'bien').reduce((s, c) => s + c.total, 0);
  $('#t-cobrar').textContent = plata(suma('venta'));
  $('#t-pagar').textContent = plata(suma('compra'));
  $('#vaciar').hidden = !comprobantes.length;
  const titulo = { bien: 'Registrada', duda: 'A confirmar, no se suma', repetido: 'Duplicada, no se suma' };
  $('#lista-comp').replaceChildren(...(comprobantes.length ? comprobantes.map(c => {
    const li = crear('li', null, c.estado);
    li.append(crear('b', `${c.quien}, factura ${c.numero}`), crear('span', `${titulo[c.estado]}. ${c.nota}`));
    return li;
  }) : [crear('li', 'No hay comprobantes registrados.', 'vacia')]));
}
$('#f-comp').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, c = { tipo: f.tipo.value, quien: f.quien.value.trim(), numero: f.numero.value.trim() };
  const fallar = (campo, txt) => { $('#f-aviso').textContent = txt; campo.focus(); };
  if (!c.quien) return fallar(f.quien, 'Ingresá un cliente o proveedor. Puede ser ficticio.');
  if (!c.numero) return fallar(f.numero, 'Ingresá un número de factura. Se usa para detectar duplicados.');
  for (const k of ['neto', 'iva', 'total']) {
    c[k] = leerImporte(f[k].value);
    if (Number.isNaN(c[k])) return fallar(f[k], 'Ingresá el importe solo con números, por ejemplo 1500 o 1.500,50.');
  }
  Object.assign(c, controlar(c, comprobantes));
  comprobantes.push(c);
  $('#f-aviso').textContent = '';
  dibujarComprobantes();
  $('#lista-comp').lastElementChild.classList.add('nuevo');
  e.target.reset();
  f.tipo.value = c.tipo;
  f.quien.focus();
});
$('#vaciar').addEventListener('click', () => { comprobantes = []; dibujarComprobantes(); });
$('#f-comp').reset();
dibujarComprobantes();

// ---------- Contacto ----------
if (navigator.clipboard) {
  const boton = $('#copiar');
  let vuelta;
  boton.hidden = false;
  boton.addEventListener('click', async () => {
    let texto = 'Dirección copiada';
    try { await navigator.clipboard.writeText(boton.dataset.correo); } catch { texto = 'No se pudo copiar'; }
    boton.textContent = $('#copia-aviso').textContent = texto;
    clearTimeout(vuelta);
    vuelta = setTimeout(() => { boton.textContent = 'Copiar dirección'; $('#copia-aviso').textContent = ''; }, 2500);
  });
}

// ---------- Animaciones ----------
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('anima');
  const alVer = new IntersectionObserver(vistas => vistas.forEach(v => {
    if (!v.isIntersecting) return;
    alVer.unobserve(v.target);
    v.target.classList.add(v.target.matches('.caso') ? 'corre' : 'visto');
  }), { threshold: .3 });
  document.querySelectorAll('h2, .capturas, .caso').forEach(e => alVer.observe(e));

  // Portada: las hojas acompañan el puntero y se separan al bajar. El ciclo se detiene al llegar a destino.
  const portada = $('.talonario'), meta = { x: 0, y: 0 }, va = { x: 0, y: 0 };
  let andando = false;
  const paso = () => {
    va.x += (meta.x - va.x) * .09;
    va.y += (meta.y - va.y) * .16;
    andando = Math.abs(meta.x - va.x) + Math.abs(meta.y - va.y) > .002;
    if (!andando) Object.assign(va, meta);
    portada.style.setProperty('--h1', `${(va.x * 1.2).toFixed(3)}%`);
    portada.style.setProperty('--h2', `${(va.x * 3.5 + va.y * 9).toFixed(3)}%`);
    portada.style.setProperty('--c', (va.x * .35 + va.y * 1.6).toFixed(3));
    if (andando) requestAnimationFrame(paso);
  };
  const mover = () => { if (!andando) { andando = true; requestAnimationFrame(paso); } };
  portada.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    meta.x = e.clientX / innerWidth * 2 - 1;
    mover();
  });
  portada.addEventListener('pointerleave', () => { meta.x = 0; mover(); });
  const bajar = () => {
    const y = Math.min(1, scrollY / portada.offsetHeight);
    if (y !== meta.y) { meta.y = y; mover(); }
  };
  addEventListener('scroll', bajar, { passive: true });
  bajar();
}
