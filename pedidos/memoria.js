// Versión de la API para la demo. Repite las reglas de PedidoServicio en la memoria de la pestaña:
// no usa servidor, cookies ni almacenamiento del navegador.
const SIGUIENTES = {
  PENDIENTE: ['PREPARADO', 'CANCELADO'],
  PREPARADO: ['EN_REPARTO', 'CANCELADO'],
  EN_REPARTO: ['ENTREGADO', 'PREPARADO'],
  ENTREGADO: [],
  CANCELADO: []
};
const base = { clientes: [], productos: [], pedidos: [], repartos: [] };
const ultimoId = { clientes: 0, productos: 0, pedidos: 0, repartos: 0 }; // numeración propia de cada tabla, como en la base

const copia = x => structuredClone(x);
const suma = (lista, f) => lista.reduce((total, x) => total + f(x), 0);
const plata = n => Math.round(n * 100) / 100;
const porTexto = campo => (a, b) => a[campo].localeCompare(b[campo], 'es') || a.id - b.id;

function buscar(tabla, id, nombre) {
  const fila = base[tabla].find(x => x.id === id);
  if (!fila) throw new Error(`No existe ${nombre} ${id}`);
  return fila;
}
function agregar(tabla, fila) {
  const nueva = { id: ++ultimoId[tabla], ...fila };
  base[tabla].push(nueva);
  return nueva;
}
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
const enteroPositivo = n => Number.isInteger(n) && n > 0 && n <= 1000000;

function resumen(p) {
  const cliente = buscar('clientes', p.clienteId, 'el cliente');
  return {
    id: p.id, cliente: cliente.nombre, localidad: cliente.localidad, estado: p.estado,
    creadoEn: p.creadoEn, repartoId: p.repartoId,
    unidades: suma(p.items, i => i.cantidad), total: plata(suma(p.items, i => i.cantidad * i.precioUnitario))
  };
}
function detalle(p) {
  return copia({
    pedido: resumen(p),
    items: p.items.map(i => ({ ...i, subtotal: plata(i.cantidad * i.precioUnitario) })),
    historial: p.historial
  });
}
function pasar(p, nuevo, repartoId) {
  exigir(SIGUIENTES[p.estado].includes(nuevo), `El pedido ${p.id} está ${p.estado} y no puede pasar a ${nuevo}`);
  p.estado = nuevo;
  p.repartoId = repartoId;
  p.historial.push({ estado: nuevo, cambiadoEn: new Date().toISOString() });
}

const reportes = {
  productos() {
    const filas = new Map();
    for (const p of base.pedidos.filter(x => x.estado === 'ENTREGADO')) {
      for (const i of p.items) {
        const { codigo, nombre } = buscar('productos', i.productoId, 'el producto');
        const f = filas.get(codigo) || { codigo, producto: nombre, unidades: 0, facturado: 0 };
        f.unidades += i.cantidad;
        f.facturado = plata(f.facturado + i.cantidad * i.precioUnitario);
        filas.set(codigo, f);
      }
    }
    return [...filas.values()].sort((a, b) => b.facturado - a.facturado || a.codigo.localeCompare(b.codigo));
  },
  clientes() {
    return base.clientes.map(c => {
      const suyos = base.pedidos.filter(p => p.clienteId === c.id && p.estado === 'ENTREGADO');
      return { cliente: c.nombre, pedidos: suyos.length, facturado: plata(suma(suyos, p => resumen(p).total)) };
    }).sort((a, b) => b.facturado - a.facturado || a.cliente.localeCompare(b.cliente, 'es'));
  },
  'stock-bajo'() {
    return base.productos.filter(p => p.stock <= 5)
      .map(p => ({ codigo: p.codigo, producto: p.nombre, stock: p.stock }))
      .sort((a, b) => a.stock - b.stock || a.codigo.localeCompare(b.codigo));
  },
  demora() {
    const entregados = base.pedidos.filter(p => p.estado === 'ENTREGADO');
    const horas = suma(entregados, p => (new Date(p.historial.at(-1).cambiadoEn) - new Date(p.creadoEn)) / 3600000);
    return { entregados: entregados.length, horasPromedio: entregados.length ? plata(horas / entregados.length) : 0 };
  }
};

export const api = {
  clientes: async () => copia(base.clientes).sort(porTexto('nombre')),
  crearCliente: async c => copia(agregar('clientes', c)),
  productos: async () => copia(base.productos).sort(porTexto('nombre')),
  crearProducto: async p => {
    exigir(!base.productos.some(x => x.codigo === p.codigo),
      'La base de datos rechazó el cambio: el dato está repetido o en uso');
    return copia(agregar('productos', p));
  },
  ingresarStock: async (id, cantidad) => {
    exigir(enteroPositivo(cantidad), 'La cantidad tiene que ser un número entero mayor a 0');
    const p = buscar('productos', id, 'el producto');
    p.stock += cantidad;
    return copia(p);
  },
  pedidos: async estado => base.pedidos.filter(p => !estado || p.estado === estado).map(resumen).reverse().slice(0, 50),
  pedido: async id => detalle(buscar('pedidos', id, 'el pedido')),
  crearPedido: async ({ clienteId, items }) => {
    buscar('clientes', clienteId, 'el cliente');
    exigir(items.length && items.every(i => enteroPositivo(i.cantidad)), 'Revisá las cantidades del pedido');
    exigir(new Set(items.map(i => i.productoId)).size === items.length, 'Hay un producto repetido en el pedido');
    const renglones = items.map(i => ({ ...i, producto: buscar('productos', i.productoId, 'el producto') }));
    // Primero se controla todo y recién después se descuenta: equivale a la transacción de la base.
    for (const { producto, cantidad } of renglones) {
      exigir(producto.stock >= cantidad, `No alcanza el stock de ${producto.nombre}: quedan ${producto.stock}`);
    }
    renglones.forEach(r => { r.producto.stock -= r.cantidad; });
    const ahora = new Date().toISOString();
    return detalle(agregar('pedidos', {
      clienteId, estado: 'PENDIENTE', creadoEn: ahora, repartoId: null,
      historial: [{ estado: 'PENDIENTE', cambiadoEn: ahora }],
      items: renglones.map(r => ({
        productoId: r.producto.id, producto: r.producto.nombre, cantidad: r.cantidad, precioUnitario: r.producto.precio
      }))
    }));
  },
  cambiarEstado: async (id, estado) => {
    const p = buscar('pedidos', id, 'el pedido');
    exigir(estado !== 'EN_REPARTO', 'Para despachar un pedido hay que incluirlo en un reparto');
    pasar(p, estado, estado === 'ENTREGADO' ? p.repartoId : null);
    if (estado === 'CANCELADO') {
      p.items.forEach(i => { buscar('productos', i.productoId, 'el producto').stock += i.cantidad; });
    }
    return detalle(p);
  },
  repartos: async () => base.repartos.map(r => {
    const suyos = base.pedidos.filter(p => p.repartoId === r.id);
    return { ...r, pedidos: suyos.length, entregados: suyos.filter(p => p.estado === 'ENTREGADO').length };
  }).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id),
  crearReparto: async ({ pedidoIds, ...r }) => {
    const pedidos = pedidoIds.map(id => buscar('pedidos', id, 'el pedido'));
    const malo = pedidos.find(p => p.estado !== 'PREPARADO');
    exigir(!malo, malo && `El pedido ${malo.id} está ${malo.estado} y no puede pasar a EN_REPARTO`);
    const reparto = agregar('repartos', r);
    pedidos.forEach(p => pasar(p, 'EN_REPARTO', reparto.id));
    return { ...reparto, pedidos: pedidos.length, entregados: 0 };
  },
  reporte: async nombre => reportes[nombre]()
};

/** Datos inventados, sin personas: solo se cargan si el visitante toca "Cargar ejemplo". */
export async function cargarEjemplo() {
  const comercio = await api.crearCliente({ nombre: 'Comercio de ejemplo', telefono: '', direccion: 'Calle 1 N.º 100', localidad: 'Localidad A' });
  const deposito = await api.crearCliente({ nombre: 'Depósito de ejemplo', telefono: '', direccion: 'Calle 2 N.º 200', localidad: 'Localidad B' });
  const productos = [];
  for (const [nombre, precio, stock] of [['Caja de cartón', 1800, 40], ['Cinta de embalar', 2500, 25], ['Film para pallets', 14500, 6]]) {
    productos.push(await api.crearProducto({ codigo: 'EJ-' + (ultimoId.productos + 1), nombre, precio, stock }));
  }
  const primero = await api.crearPedido({ clienteId: comercio.id, items: [{ productoId: productos[0].id, cantidad: 10 }, { productoId: productos[1].id, cantidad: 4 }] });
  await api.crearPedido({ clienteId: deposito.id, items: [{ productoId: productos[2].id, cantidad: 2 }] });
  await api.cambiarEstado(primero.pedido.id, 'PREPARADO');
}
