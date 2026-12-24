// Versión de la API para la demo. Repite las reglas de bot.py y tickets.py en la memoria de la pestaña:
// no usa servidor, cookies ni almacenamiento del navegador.
const MAX_INTENTOS = 3;
const NO_FIGURA = 'Mi problema no figura en la lista';
const SI_NO = ['Sí', 'No'];
const HORAS_OBJETIVO = { ALTA: 4, MEDIA: 8, BAJA: 24 };
const HORA = 3600000;

const respuestaHttp = await fetch('conocimiento.json');
const catalogo = new Map((await respuestaHttp.json()).map(g => [g.categoria, g.problemas]));
const tickets = [];
let conversacion = null;

const copia = x => structuredClone(x);
const exigir = (condicion, mensaje) => { if (!condicion) throw new Error(mensaje); };
const redondear = n => Math.round(n * 10) / 10;

// ---------- Chatbot ----------
const responder = (mensajes, opciones = []) => ({ mensajes, opciones, fin: false });

function elegir(texto, opciones) {
  if (/^\d+$/.test(texto)) return opciones[Number(texto) - 1] ?? null;
  return opciones.find(o => o.toLowerCase() === texto.toLowerCase()) ?? null;
}
function siNo(texto) {
  const t = texto.toLowerCase().replace(/\.+$/, '');
  if (['sí', 'si', 's', '1'].includes(t)) return true;
  if (['no', 'n', '2'].includes(t)) return false;
  return null;
}
function reintentar(c, opciones) {
  c.intentos++;
  if (c.intentos < MAX_INTENTOS) return responder(['La respuesta no es válida. Seleccione una de las opciones.'], opciones);
  c.detalle ||= 'La persona no pudo completar el diagnóstico con el asistente.';
  return cerrar(c, 'MEDIA');
}
function pedirDetalle(c) {
  c.estado = 'DETALLE';
  return responder(['Describa el problema con el mayor detalle posible.']);
}
function preguntarImpacto(c) {
  c.estado = 'IMPIDE';
  return responder(['El caso se derivará a un técnico. ¿El problema le impide trabajar?'], SI_NO);
}
function cerrar(c, prioridad, resuelto = false) {
  c.estado = 'FIN';
  const ahora = new Date();
  const ticket = {
    id: tickets.length + 1, nombre: c.nombre, sector: c.sector, categoria: c.problema ? c.categoria : 'Sin categoría',
    detalle: c.detalle, prioridad, estado: resuelto ? 'RESUELTO' : 'ABIERTO', resuelto_por_bot: resuelto, tecnico: null,
    creado_en: ahora.toISOString(), vence_en: new Date(+ahora + HORAS_OBJETIVO[prioridad] * HORA).toISOString(),
    resuelto_en: resuelto ? ahora.toISOString() : null, eventos: []
  };
  tickets.push(ticket);
  registrar(ticket, resuelto ? 'Resuelto por el asistente virtual' : 'Derivado por el asistente virtual');
  const texto = resuelto
    ? `El caso quedó registrado como resuelto con el número ${ticket.id}.`
    : `Se generó el ticket ${ticket.id} con prioridad ${prioridad.toLowerCase()}. El plazo de resolución es de ${HORAS_OBJETIVO[prioridad]} horas.`;
  return { mensajes: [texto], opciones: [], fin: true };
}

const PASOS = {
  NOMBRE(c, texto) {
    if (texto.length < 2 || texto.length > 60) return responder(['El nombre debe tener entre 2 y 60 caracteres.']);
    c.nombre = texto;
    c.estado = 'SECTOR';
    return responder([`Gracias, ${texto}. ¿En qué sector trabaja?`]);
  },
  SECTOR(c, texto) {
    if (texto.length < 2 || texto.length > 60) return responder(['El sector debe tener entre 2 y 60 caracteres.']);
    c.sector = texto;
    c.estado = 'CATEGORIA';
    return responder(['Seleccione la categoría del problema.'], [...catalogo.keys(), NO_FIGURA]);
  },
  CATEGORIA(c, texto) {
    const opciones = [...catalogo.keys(), NO_FIGURA];
    const elegida = elegir(texto, opciones);
    if (elegida === null) return reintentar(c, opciones);
    c.intentos = 0;
    if (elegida === NO_FIGURA) return pedirDetalle(c);
    c.categoria = elegida;
    c.estado = 'PROBLEMA';
    return responder(['¿Cuál de estos casos describe mejor el problema?'],
      [...catalogo.get(elegida).map(p => p.titulo), NO_FIGURA]);
  },
  PROBLEMA(c, texto) {
    const problemas = catalogo.get(c.categoria);
    const opciones = [...problemas.map(p => p.titulo), NO_FIGURA];
    const elegida = elegir(texto, opciones);
    if (elegida === null) return reintentar(c, opciones);
    c.intentos = 0;
    if (elegida === NO_FIGURA) return pedirDetalle(c);
    c.problema = problemas.find(p => p.titulo === elegida);
    c.detalle = c.problema.titulo;
    c.estado = 'CONFIRMACION';
    const aviso = c.problema.requiere_tecnico
      ? 'Este caso suele requerir un técnico. Antes de derivarlo, realice estas comprobaciones:'
      : 'Siga estos pasos:';
    return responder([aviso, ...c.problema.pasos.map((p, i) => `${i + 1}. ${p}`), '¿El problema quedó resuelto?'], SI_NO);
  },
  CONFIRMACION(c, texto) {
    const resuelto = siNo(texto);
    if (resuelto === null) return reintentar(c, SI_NO);
    c.intentos = 0;
    return resuelto ? cerrar(c, 'BAJA', true) : preguntarImpacto(c);
  },
  DETALLE(c, texto) {
    if (texto.length < 10) return responder(['Describa el problema con un texto de entre 10 y 500 caracteres.']);
    c.detalle = texto;
    return preguntarImpacto(c);
  },
  IMPIDE(c, texto) {
    const valor = siNo(texto);
    if (valor === null) return reintentar(c, SI_NO);
    c.intentos = 0;
    c.impide = valor;
    c.estado = 'AFECTA';
    return responder(['¿Afecta a otras personas del sector?'], SI_NO);
  },
  AFECTA(c, texto) {
    const valor = siNo(texto);
    if (valor === null) return reintentar(c, SI_NO);
    return cerrar(c, ['BAJA', 'MEDIA', 'ALTA'][Number(c.impide) + Number(valor)]);
  }
};

// ---------- Tickets ----------
function registrar(ticket, texto) {
  ticket.eventos.push({ texto, creado_en: new Date().toISOString() });
}
function buscar(id) {
  const ticket = tickets.find(t => t.id === id);
  exigir(ticket, `No existe el ticket ${id}`);
  return ticket;
}
function controlarTexto(campo, texto, maximo) {
  const limpio = texto.trim();
  exigir(limpio.length >= 2 && limpio.length <= maximo, `El campo ${campo} debe tener entre 2 y ${maximo} caracteres`);
  return limpio;
}
const conVencimiento = t => copia({ ...t, vencido: (t.resuelto_en || new Date().toISOString()) > t.vence_en });
const terminado = t => t.estado === 'RESUELTO';

export const api = {
  iniciarChat: async () => {
    conversacion = { estado: 'NOMBRE', intentos: 0, detalle: '' };
    return { id: 'demo', ...responder(['Mesa de ayuda, asistente virtual.', 'Para comenzar, indique su nombre.']) };
  },
  continuarChat: async (_id, texto) => {
    const limpio = texto.trim().split(/\s+/).join(' ');
    exigir(limpio.length >= 1 && limpio.length <= 500, 'El campo texto debe tener entre 1 y 500 caracteres');
    exigir(conversacion && conversacion.estado !== 'FIN', 'La conversación ya finalizó');
    return { id: 'demo', ...PASOS[conversacion.estado](conversacion, limpio) };
  },
  tickets: async estado => tickets.filter(t => !estado || t.estado === estado).map(conVencimiento).sort((a, b) =>
    terminado(a) - terminado(b) || (terminado(a) ? 0 : a.vence_en.localeCompare(b.vence_en)) || b.id - a.id),
  ticket: async id => conVencimiento(buscar(id)),
  tomar: async (id, tecnico) => {
    const nombre = controlarTexto('tecnico', tecnico, 60);
    const t = buscar(id);
    exigir(t.estado === 'ABIERTO', 'Solo se puede tomar un ticket abierto');
    t.estado = 'EN_CURSO';
    t.tecnico = nombre;
    registrar(t, `Asignado a ${nombre}`);
  },
  anotar: async (id, texto) => {
    const nota = controlarTexto('texto', texto, 500);
    const t = buscar(id);
    exigir(!terminado(t), 'El ticket ya está resuelto');
    registrar(t, nota);
  },
  resolver: async (id, solucion) => {
    const texto = controlarTexto('solucion', solucion, 500);
    const t = buscar(id);
    exigir(t.estado === 'EN_CURSO', 'Solo se puede resolver un ticket en curso');
    t.estado = 'RESUELTO';
    t.resuelto_en = new Date().toISOString();
    registrar(t, `Solución: ${texto}`);
  },
  metricas: async () => {
    const lista = tickets.map(conVencimiento);
    const porTecnico = lista.filter(t => terminado(t) && !t.resuelto_por_bot);
    const horas = porTecnico.map(t => (new Date(t.resuelto_en) - new Date(t.creado_en)) / HORA);
    const categorias = {};
    for (const t of lista) {
      const c = categorias[t.categoria] ||= { categoria: t.categoria, tickets: 0, resueltos_por_bot: 0 };
      c.tickets++;
      c.resueltos_por_bot += Number(t.resuelto_por_bot);
    }
    return {
      total: lista.length,
      resueltos_por_bot: lista.filter(t => t.resuelto_por_bot).length,
      pendientes: lista.filter(t => !terminado(t)).length,
      vencidos: lista.filter(t => !terminado(t) && t.vencido).length,
      horas_promedio: horas.length ? redondear(horas.reduce((a, b) => a + b) / horas.length) : null,
      porcentaje_en_plazo: porTecnico.length ? Math.round(100 * porTecnico.filter(t => !t.vencido).length / porTecnico.length) : null,
      categorias: Object.values(categorias).sort((a, b) => b.tickets - a.tickets || a.categoria.localeCompare(b.categoria))
    };
  }
};
