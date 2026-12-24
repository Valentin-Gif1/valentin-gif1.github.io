// Copia para el portfolio: siempre funciona en memoria, sin la API de Java
const DEMO = true;
const { api, cargarEjemplo } = await import('./memoria.js');

const $ = selector => document.querySelector(selector);
const contenido = $('#contenido');
const ESTADOS = { PENDIENTE: 'Pendiente', PREPARADO: 'Preparado', EN_REPARTO: 'En reparto', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' };
const ACCIONES = {
  PENDIENTE: [['PREPARADO', 'Marcar preparado'], ['CANCELADO', 'Cancelar pedido']],
  PREPARADO: [['CANCELADO', 'Cancelar pedido']],
  EN_REPARTO: [['ENTREGADO', 'Entregado'], ['PREPARADO', 'Volvió al depósito']],
  ENTREGADO: [],
  CANCELADO: []
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pesos = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n);
const fechaHora = f => new Date(f).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
const fecha = f => f.split('-').reverse().join('/');
const hoy = () => new Date().toLocaleDateString('sv-SE');
const etiqueta = e => `<span class="estado ${e}">${ESTADOS[e]}</span>`;

let temporizador;
function mensaje(texto, error = false) {
  const m = $('#mensaje');
  m.textContent = texto;
  m.className = error ? 'error' : '';
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { m.textContent = ''; }, error ? 6000 : 3000);
}

/** columnas: [título, función que devuelve el HTML de la celda, es numérica] */
function tabla(filas, columnas, vacio) {
  if (!filas.length) return `<div class="tabla"><p class="vacio">${vacio}</p></div>`;
  const clase = num => num ? ' class="num"' : '';
  return `<div class="tabla"><table>
    <thead><tr>${columnas.map(([t, , n]) => `<th${clase(n)}>${t}</th>`).join('')}</tr></thead>
    <tbody>${filas.map(f => `<tr>${columnas.map(([, celda, n]) => `<td${clase(n)}>${celda(f)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

const campo = (nombre, texto, atributos = '') => `<label>${texto}<input name="${nombre}" ${atributos}></label>`;

// ---------- Pantallas ----------
let filtro = '';
const pantallas = {
  async pedidos() {
    const pedidos = await api.pedidos(filtro);
    return `
      <div class="barra">
        <h2>Pedidos</h2>
        <div class="acciones">
          <select id="filtro" aria-label="Filtrar por estado" style="width:auto;margin:0">
            <option value="">Todos los estados</option>
            ${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          <button class="principal" data-ir="nuevo">Nuevo pedido</button>
        </div>
      </div>
      ${tabla(pedidos, [
        ['N.º', p => p.id],
        ['Fecha', p => fechaHora(p.creadoEn)],
        ['Cliente', p => esc(p.cliente)],
        ['Localidad', p => esc(p.localidad)],
        ['Estado', p => etiqueta(p.estado)],
        ['Unidades', p => p.unidades, true],
        ['Total', p => pesos(p.total), true],
        ['', p => `<button data-ir="pedido/${p.id}">Ver</button>`]
      ], filtro ? 'No hay pedidos en ese estado.' : 'Todavía no hay pedidos. Cargá un cliente y un producto, y después creá el primero.')}`;
  },

  async pedido(id) {
    const { pedido: p, items, historial } = await api.pedido(Number(id));
    return `
      <div class="barra"><h2>Pedido ${p.id}</h2><button data-ir="pedidos">Volver</button></div>
      <p>${esc(p.cliente)}, ${esc(p.localidad)}. ${etiqueta(p.estado)}${p.repartoId ? `, reparto ${p.repartoId}` : ''}</p>
      <div class="acciones">
        ${ACCIONES[p.estado].map(([e, t]) => `<button class="${e === 'CANCELADO' ? 'peligro' : 'principal'}" data-pedido="${p.id}" data-estado="${e}">${t}</button>`).join('')}
        ${p.estado === 'PREPARADO' ? '<button class="principal" data-ir="repartos">Armar reparto</button>' : ''}
      </div>
      <h3>Productos</h3>
      ${tabla(items, [
        ['Producto', i => esc(i.producto)],
        ['Cantidad', i => i.cantidad, true],
        ['Precio', i => pesos(i.precioUnitario), true],
        ['Subtotal', i => pesos(i.subtotal), true]
      ])}
      <p class="num"><strong>Total: ${pesos(p.total)}</strong></p>
      <h3>Historial</h3>
      ${tabla(historial, [['Estado', h => ESTADOS[h.estado]], ['Fecha', h => fechaHora(h.cambiadoEn)]])}`;
  },

  async nuevo() {
    const [clientes, productos] = await Promise.all([api.clientes(), api.productos()]);
    if (!clientes.length || !productos.length) {
      return `<h2>Nuevo pedido</h2><div class="tabla"><p class="vacio">Para crear un pedido hace falta al menos un cliente y un producto.</p></div>
        <p class="acciones"><button data-ir="clientes">Ir a clientes</button><button data-ir="productos">Ir a productos</button></p>`;
    }
    return `
      <div class="barra"><h2>Nuevo pedido</h2><button data-ir="pedidos">Volver</button></div>
      <form data-form="pedido">
        <div class="campos"><label>Cliente<select name="cliente" required>
          ${clientes.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select></label></div>
        <div id="renglones"></div>
        <template id="renglon"><div class="renglon">
          <label>Producto<select name="producto">
            ${productos.map(p => `<option value="${p.id}">${esc(p.nombre)}, ${pesos(p.precio)} (stock ${p.stock})</option>`).join('')}</select></label>
          <label>Cantidad<input name="cantidad" type="number" min="1" max="1000000" step="1" value="1" required></label>
          <button type="button" data-quitar>Quitar</button>
        </div></template>
        <div class="acciones">
          <button type="button" data-agregar>Agregar producto</button>
          <button class="principal">Crear pedido</button>
        </div>
      </form>`;
  },

  async repartos() {
    const [repartos, listos] = await Promise.all([api.repartos(), api.pedidos('PREPARADO')]);
    return `
      <h2>Repartos</h2>
      <form data-form="reparto">
        <h3 style="margin-top:0">Pedidos listos para salir</h3>
        ${tabla(listos, [
          ['', p => `<input type="checkbox" name="pedido" value="${p.id}" aria-label="Incluir pedido ${p.id}">`],
          ['N.º', p => p.id],
          ['Cliente', p => esc(p.cliente)],
          ['Localidad', p => esc(p.localidad)],
          ['Unidades', p => p.unidades, true]
        ], 'No hay pedidos preparados.')}
        ${listos.length ? `<div class="campos" style="margin-top:14px">
          ${campo('fecha', 'Fecha', `type="date" value="${hoy()}" required`)}
          ${campo('chofer', 'Chofer', 'maxlength="80" required')}
          ${campo('vehiculo', 'Vehículo (opcional)', 'maxlength="40"')}
        </div><button class="principal">Crear reparto</button>` : ''}
      </form>
      ${tabla(repartos, [
        ['N.º', r => r.id],
        ['Fecha', r => fecha(r.fecha)],
        ['Chofer', r => esc(r.chofer)],
        ['Vehículo', r => esc(r.vehiculo)],
        ['Entregados', r => `${r.entregados} de ${r.pedidos}`, true]
      ], 'Todavía no hay repartos.')}`;
  },

  async productos() {
    return `
      <h2>Productos</h2>
      <form data-form="producto">
        <div class="campos">
          ${campo('codigo', 'Código', 'maxlength="20" required')}
          ${campo('nombre', 'Nombre', 'maxlength="80" required')}
          ${campo('precio', 'Precio', 'type="number" min="0" max="9999999999" step="0.01" required')}
          ${campo('stock', 'Stock inicial', 'type="number" min="0" max="1000000" step="1" value="0" required')}
        </div>
        <button class="principal">Agregar producto</button>
      </form>
      ${tabla(await api.productos(), [
        ['Código', p => esc(p.codigo)],
        ['Nombre', p => esc(p.nombre)],
        ['Precio', p => pesos(p.precio), true],
        ['Stock', p => p.stock, true],
        ['Ingreso de stock', p => `<span class="acciones"><input type="number" min="1" step="1" value="10" aria-label="Cantidad que ingresa de ${esc(p.nombre)}" style="width:90px;margin:0"><button data-ingreso="${p.id}">Sumar</button></span>`]
      ], 'Todavía no hay productos.')}`;
  },

  async clientes() {
    return `
      <h2>Clientes</h2>
      <form data-form="cliente">
        <div class="campos">
          ${campo('nombre', 'Nombre', 'maxlength="80" required')}
          ${campo('telefono', 'Teléfono (opcional)', 'maxlength="30"')}
          ${campo('direccion', 'Dirección', 'maxlength="120" required')}
          ${campo('localidad', 'Localidad', 'maxlength="60" required')}
        </div>
        <button class="principal">Agregar cliente</button>
      </form>
      ${tabla(await api.clientes(), [
        ['Nombre', c => esc(c.nombre)],
        ['Teléfono', c => esc(c.telefono)],
        ['Dirección', c => esc(c.direccion)],
        ['Localidad', c => esc(c.localidad)]
      ], 'Todavía no hay clientes.')}`;
  },

  async reportes() {
    const [productos, clientes, stock, demora] = await Promise.all(['productos', 'clientes', 'stock-bajo', 'demora'].map(api.reporte));
    return `
      <h2>Reportes</h2>
      <p>Pedidos entregados: <strong>${demora.entregados}</strong>. Demora promedio desde que se crean:
        <strong>${demora.horasPromedio.toLocaleString('es-AR')} horas</strong>.</p>
      <h3>Ventas por producto</h3>
      ${tabla(productos, [
        ['Código', f => esc(f.codigo)], ['Producto', f => esc(f.producto)],
        ['Unidades', f => f.unidades, true], ['Facturado', f => pesos(f.facturado), true]
      ], 'Todavía no hay entregas.')}
      <h3>Ventas por cliente</h3>
      ${tabla(clientes, [
        ['Cliente', f => esc(f.cliente)], ['Pedidos entregados', f => f.pedidos, true], ['Facturado', f => pesos(f.facturado), true]
      ], 'Todavía no hay clientes.')}
      <h3>Productos con 5 unidades o menos</h3>
      ${tabla(stock, [
        ['Código', f => esc(f.codigo)], ['Producto', f => esc(f.producto)], ['Stock', f => f.stock, true]
      ], 'No hay productos con stock bajo.')}`;
  }
};

let turno = 0;
async function mostrar() {
  const [nombre, id] = location.hash.slice(1).split('/');
  const pantalla = Object.hasOwn(pantallas, nombre) ? nombre : 'pedidos';
  const seccion = ['pedido', 'nuevo'].includes(pantalla) ? 'pedidos' : pantalla;
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('activo', a.hash === '#' + seccion));
  const actual = ++turno;
  let html;
  try {
    html = await pantallas[pantalla](id);
  } catch (e) {
    html = `<div class="tabla"><p class="vacio">${esc(e.message)}</p></div>`;
  }
  if (actual !== turno) return; // mientras cargaba se abrió otra pantalla
  contenido.innerHTML = html;
  if (pantalla === 'nuevo') agregarRenglon();
}
function ir(ruta) {
  if (location.hash === '#' + ruta) mostrar(); else location.hash = ruta;
}
function agregarRenglon() {
  const modelo = $('#renglon');
  if (modelo) $('#renglones').append(modelo.content.cloneNode(true));
}

/** Ejecuta un cambio con el botón bloqueado, para que un doble clic no lo repita. */
async function hacer(boton, accion, texto) {
  boton.disabled = true;
  try {
    await accion();
    if (texto) mensaje(texto);
  } catch (e) {
    mensaje(e.message, true);
  } finally {
    boton.disabled = false;
  }
}

// ---------- Formularios ----------
const formularios = {
  async cliente(d) {
    await api.crearCliente(Object.fromEntries([...d].map(([k, v]) => [k, v.trim()])));
    await mostrar();
    return 'Cliente agregado';
  },
  async producto(d) {
    await api.crearProducto({
      codigo: d.get('codigo').trim(), nombre: d.get('nombre').trim(), precio: Number(d.get('precio')), stock: Number(d.get('stock'))
    });
    await mostrar();
    return 'Producto agregado';
  },
  async pedido(d) {
    const cantidades = d.getAll('cantidad');
    const items = d.getAll('producto').map((p, i) => ({ productoId: Number(p), cantidad: Number(cantidades[i]) }));
    if (!items.length) throw new Error('Agregá al menos un producto');
    const creado = await api.crearPedido({ clienteId: Number(d.get('cliente')), items });
    ir('pedido/' + creado.pedido.id);
    return 'Pedido creado';
  },
  async reparto(d) {
    const pedidoIds = d.getAll('pedido').map(Number);
    if (!pedidoIds.length) throw new Error('Elegí al menos un pedido');
    await api.crearReparto({ fecha: d.get('fecha'), chofer: d.get('chofer').trim(), vehiculo: d.get('vehiculo').trim(), pedidoIds });
    await mostrar();
    return 'Reparto creado';
  }
};

contenido.addEventListener('submit', e => {
  e.preventDefault();
  hacer(e.submitter, async () => mensaje(await formularios[e.target.dataset.form](new FormData(e.target))));
});
contenido.addEventListener('change', e => {
  if (e.target.id === 'filtro') { filtro = e.target.value; mostrar(); }
});
contenido.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ir) ir(b.dataset.ir);
  if ('agregar' in b.dataset) agregarRenglon();
  if ('quitar' in b.dataset) b.closest('.renglon').remove();
  if (b.dataset.estado) {
    hacer(b, async () => { await api.cambiarEstado(Number(b.dataset.pedido), b.dataset.estado); await mostrar(); }, 'Pedido actualizado');
  }
  if (b.dataset.ingreso) {
    const cantidad = Number(b.previousElementSibling.value);
    hacer(b, async () => { await api.ingresarStock(Number(b.dataset.ingreso), cantidad); await mostrar(); }, 'Stock actualizado');
  }
});

if (DEMO) {
  $('#avisoDemo').hidden = false;
  $('#cargarEjemplo').addEventListener('click', e =>
    hacer(e.target, async () => { await cargarEjemplo(); await mostrar(); }, 'Ejemplo cargado'));
}
window.addEventListener('hashchange', mostrar);
mostrar();
