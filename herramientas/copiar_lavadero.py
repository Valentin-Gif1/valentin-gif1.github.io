"""Genera lavadero/index.html a partir de rr-detail: arranca sin clientes, no guarda y no se conecta a nada.

Uso: python herramientas/copiar_lavadero.py ruta/a/rr-detail/index.html
"""
import sys
from pathlib import Path

html = Path(sys.argv[1]).read_text(encoding="utf-8")


def cambiar(viejo, nuevo):
    global html
    if html.count(viejo) != 1:
        sys.exit(f"Se esperaba 1 vez y aparece {html.count(viejo)}: {viejo[:70]!r}")
    html = html.replace(viejo, nuevo)


def cortar(desde, hasta, nuevo):
    """Reemplaza desde `desde` (incluido) hasta `hasta` (sin incluir)."""
    global html
    if html.count(desde) != 1 or html.count(hasta) != 1:
        sys.exit(f"Corte ambiguo: {desde[:50]!r} / {hasta[:50]!r}")
    a, b = html.index(desde), html.index(hasta)
    html = html[:a] + nuevo + html[b:]


# Encabezado: sin instalación como app y sin permiso para conectarse a ningún lado
cambiar('<link rel="icon" id="favicon" href="icon-192.png">\n<link rel="manifest" href="manifest.webmanifest">\n'
        '<link rel="apple-touch-icon" href="icon-180.png">\n',
        '<link rel="icon" id="favicon" href="data:,">\n<meta name="robots" content="noindex">\n'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; '
        'style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'">\n')

# Aviso y textos
cambiar('<div class="demo-aviso" id="demoAviso" hidden>', '<div class="demo-aviso">')
cambiar('Demo con datos inventados. Los cambios quedan solo en este navegador.',
        'Cargá lo que quieras. No se guarda: al recargar o cerrar la página se borra todo.')
cambiar('id="demoReset">Reiniciar<', 'id="demoReset">Vaciar<')

# Sin pantalla de ingreso
cortar('<div class="login" id="login" hidden>', "<script>\n(() => {", "")

# Datos: sin clientes, con una lista de precios de ejemplo
cortar("  // Modo demo (?demo", "  const $ = (s, el", "  // Versión de prueba: todo vive en memoria, sin almacenamiento ni conexión\n")
cortar("  // ---------- Datos de la demo ----------", "  // ---------- Estado ----------", "")
cambiar("const seedItem = (nombre, unidad = 'u') => ({ id: uid(), nombre, precio: 0, unidad });",
        "const seedItem = (nombre, precio, unidad = 'u') => ({ id: uid(), nombre, precio, unidad });")
for nombre, precio in [("Lavado exterior", 15000), ("Lavado completo", 25000), ("Lavado + encerado", 38000),
                       ("Limpieza de tapizados", 60000), ("Lavado de motor", 22000), ("Pulido", 95000), ("Aromatizante", 3500)]:
    cambiar(f"seedItem('{nombre}')", f"seedItem('{nombre}', {precio})")
cambiar("seedItem('Mano de obra', 'h')", "seedItem('Mano de obra', 12000, 'h')")
cambiar("seedItem('Cera líquida', 'l')", "seedItem('Cera líquida', 18000, 'l')")

cortar("  let state = load();", "  function log(txt) {",
       "  const vacio = () => ({ precios: seedPrecios(), ticket: emptyTicket(), turnos: [], log: [], legacy: null });\n"
       "  let state = vacio();\n"
       "  function save() {} // a propósito: en esta versión no se guarda nada\n")

# Historial > Datos: sin cuenta ni nube
cambiar("""${cloud.user ? `<br>Cuenta: <b>${esc(cloud.user.email)}</b>` : ''}""", "")
cambiar("""        ${cloud.user ? '<button class="btn secondary" data-action="logout">Cerrar sesión</button>' : ''}\n""", "")
cortar('<p class="hint">Turnos, cobros, lista de precios y actividad se comparten', "      </div>\n      <div class=\"card\">\n        <h3 class=\"card-title\"><span><span class=\"dot\"></span>Copia de seguridad",
       '<p class="hint">En la app real, los datos se comparten entre los dispositivos del negocio. Acá quedan solo en esta pestaña.</p>\n')
cortar("    if (b.dataset.action === 'logout') {", "    if (b.dataset.action === 'exportar') {", "")
cambiar("${cloud.on ? ' (en todos los dispositivos)' : ''}", "")
cambiar("          ...(DEMO ? { demoDia: todayStr() } : {})\n", "")
cortar("  // otra pestaña abierta guardó datos", "  // si la app quedó abierta de un día", "")

# Nube y arranque
cortar("  // =====================================================\n  //  NUBE: sincronización", "  // ---------- Inicio ----------",
       "  function setSync() {\n    const el = $('#syncState');\n    el.className = 'sync off';\n    el.title = 'Versión de prueba';\n"
       "    el.querySelector('span').textContent = 'Prueba';\n    const info = $('#syncInfo');\n"
       "    if (info) info.textContent = 'versión de prueba, no se guarda nada';\n  }\n\n")
cortar("  if (DEMO) {\n    $('#demoAviso')", "})();\n</script>",
       "  $('#demoReset').addEventListener('click', async () => {\n"
       "    if (!(await askConfirm('Vaciar la prueba', 'Se borra todo lo que cargaste.', { ok: 'Vaciar' }))) return;\n"
       "    state = vacio(); renderAll(); toast('Prueba vacía');\n  });\n  setSync();\n")

for resto in ["localStorage", "sessionStorage", "firebase", "Firebase", "cloud.", "DEMO", "serviceWorker", "apiKey"]:
    if resto in html:
        sys.exit(f"Quedó un resto de la app real: {resto} -> {html[max(0,html.index(resto)-80):html.index(resto)+80]!r}")

destino = Path(__file__).resolve().parent.parent / "lavadero" / "index.html"
destino.write_text(html, encoding="utf-8")
print("Listo:", destino, len(html))
