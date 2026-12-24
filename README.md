# Portfolio de Valentín Carbone

Página estática con mis proyectos y una sección para probarlos. Lo que se carga en las pruebas queda en memoria: no se guarda ni se envía.

- `index.html`, `estilo.css`, `pagina.js`: la página.
- `lavadero/`: copia de prueba de [rr-detail](https://github.com/Valentin-Gif1/rr-detail), sin Firebase ni almacenamiento. Se regenera con `python herramientas/copiar_lavadero.py ruta/a/rr-detail/index.html`.
- `pedidos/`: demo del sistema de pedidos y despacho (el proyecto es una API en Java). Repite las reglas en JavaScript y funciona en memoria.
- `problemas.js`: datos del [bot de soporte](https://github.com/Valentin-Gif1/TPI-Organizacion-Empresarial-UTN).
- `fuentes/`: Archivo, de Omnibus-Type, con licencia SIL OFL.

Para verla en la compu: `python -m http.server 8000` y abrir `http://localhost:8000`.
