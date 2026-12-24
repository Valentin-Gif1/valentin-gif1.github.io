// Generado desde base_datos.csv del trabajo original
const PROBLEMAS = [
 {
  "categoria": "Red",
  "descripcion": "No puede conectarse a la red WiFi",
  "pasos": [
   "Verificar que el WiFi esté activado en el dispositivo.",
   "Reiniciar el router desenchufándolo 30 segundos.",
   "Olvidar la red y reconectarse ingresando la contraseña nuevamente.",
   "Si persiste, reiniciar el dispositivo."
  ],
  "escalar": false
 },
 {
  "categoria": "Red",
  "descripcion": "No puede conectarse a la VPN corporativa",
  "pasos": [
   "Verificar que tiene instalado el cliente VPN actualizado.",
   "Confirmar usuario y contraseña con RRHH.",
   "Verificar que el firewall personal no bloquea el puerto 1194.",
   "Reintentar la conexión."
  ],
  "escalar": false
 },
 {
  "categoria": "Red",
  "descripcion": "No tiene acceso a Internet",
  "pasos": [
   "Verificar que el cable de red esté bien conectado o el WiFi activo.",
   "Hacer ping a 8.8.8.8 desde CMD.",
   "Reiniciar el adaptador de red desde Panel de Control.",
   "Si no hay Internet en toda la oficina, escalar a técnico."
  ],
  "escalar": true
 },
 {
  "categoria": "Hardware",
  "descripcion": "Monitor no enciende o sin imagen",
  "pasos": [
   "Verificar que el monitor esté enchufado y el cable HDMI/VGA bien conectado.",
   "Probar con otro cable.",
   "Verificar que la PC esté encendida (led indicador).",
   "Si el monitor no tiene imagen con otra PC, requiere reemplazo."
  ],
  "escalar": true
 },
 {
  "categoria": "Hardware",
  "descripcion": "Teclado no funciona o teclas trabadas",
  "pasos": [
   "Desconectar y volver a conectar el teclado.",
   "Probar en otro puerto USB.",
   "Verificar en Administrador de dispositivos si aparece con error.",
   "Limpiar con aire comprimido si hay teclas físicamente trabadas."
  ],
  "escalar": false
 },
 {
  "categoria": "Hardware",
  "descripcion": "La PC no enciende",
  "pasos": [
   "Verificar que el cable de alimentación esté conectado.",
   "Verificar que el tomacorriente funciona con otro dispositivo.",
   "Presionar el botón de encendido por 10 segundos.",
   "Si no responde, requiere revisión de hardware."
  ],
  "escalar": true
 },
 {
  "categoria": "Software",
  "descripcion": "Pantalla azul (BSOD)",
  "pasos": [
   "Anotar el código de error que aparece en pantalla (ej: IRQL_NOT_LESS_OR_EQUAL).",
   "Reiniciar el equipo.",
   "Si se repite, iniciar en Modo Seguro.",
   "Ejecutar sfc /scannow desde CMD como administrador.",
   "Si persiste, escalar a técnico."
  ],
  "escalar": true
 },
 {
  "categoria": "Software",
  "descripcion": "La impresora no imprime",
  "pasos": [
   "Verificar que la impresora esté encendida y conectada.",
   "Revisar la cola de impresión y cancelar trabajos atascados.",
   "Reiniciar el servicio de spooler: CMD > net stop spooler > net start spooler.",
   "Reinstalar el driver si persiste."
  ],
  "escalar": false
 },
 {
  "categoria": "Software",
  "descripcion": "Microsoft Office no abre o da error de licencia",
  "pasos": [
   "Cerrar completamente todas las aplicaciones Office.",
   "Ir a Panel de Control > Programas > Reparar Office.",
   "Verificar que la cuenta tiene licencia activa en portal.office.com.",
   "Si el error persiste, desinstalar y reinstalar."
  ],
  "escalar": false
 },
 {
  "categoria": "Software",
  "descripcion": "No puede enviar ni recibir correos en Outlook",
  "pasos": [
   "Verificar conexión a Internet.",
   "Revisar que Outlook no esté en modo sin conexión (pestaña Enviar y Recibir).",
   "Eliminar y volver a agregar la cuenta de correo.",
   "Si es fallo de servidor, escalar."
  ],
  "escalar": true
 }
];
