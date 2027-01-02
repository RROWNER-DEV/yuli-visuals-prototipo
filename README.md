# Yuli Visuals
Sitio estático bilingüe de fotografía y video. Sin backend, dependencias de ejecución, base de datos ni sistema de pagos. El formulario prepara localmente un mensaje con el paquete elegido (si corresponde); el visitante debe enviarlo personalmente por Instagram.

## Estructura
- `index.html`: contenido, servicios, portafolio y reserva.
- `css/site.css`: estilos responsivos, temas y accesibilidad.
- `js/theme-init.js`: tema antes de pintar.
- `js/main.js`: navegación, tema y reproducción.
- `js/marquee.js`, `js/gallery.js`: cinta infinita accesible, filtros y visor ampliado.
- `js/language.js`, `js/translations.js`: traducción ES/EN.
- `js/booking.js`: preparación del mensaje y copiado local.
- `assets/`: materiales originales.
- `_headers`, `robots.txt`, `sitemap.xml`: seguridad y SEO.

## Desarrollo
Desde raíz: `python -m http.server 8000` y abrir http://localhost:8000.
Para probar: `python tests/static.py`, `pip install playwright==1.51.0`, `python -m playwright install chromium webkit`, `python tests/smoke.py`, `python tests/carousel_webkit.py`, `python tests/manager_demo.py`.
El pipeline de GitHub ejecuta estas pruebas en staging/main. Revisar los cambios en el preview de Cloudflare antes de fusionar a main. La rama main alimenta producción.

## Mantenimiento
Actualizar contenido comercial solo con autorización de Yuli. Conservar originales y comprobar derechos de publicación de fotos y videos; no borrar activos antiguos hasta confirmar que ninguna URL externa los usa. No añadir secretos al repositorio público. Si se añade envío directo, pagos, analítica o cuentas, diseñar backend y revisar privacidad previamente.

## Revisión pública del candidato
La rama staging tiene un preview estable de Cloudflare Pages. Solo contiene material de portafolio ya publicado; no utilizar para documentos privados ni galerías de clientes. Los originales de futuras galerías se almacenarán fuera de Git, con controles de acceso separados. El Manager real y el portal privado son candidatos implementados, aún no activados. La ruta `/demo-manager/` es una maqueta interactiva de revisión exclusivamente para staging, con datos fijos de ejemplo y sin persistencia de galerías, cuentas, cargas ni conexiones de escritura. No debe pasar a producción como panel real. No contiene ni acepta archivos privados.


La guía rápida de seis pasos aparece en cada visita hasta que se marca «No volver a mostrar automáticamente»; solo esa preferencia se guarda en localStorage del navegador. Se puede abrir o reactivar desde el botón Guía rápida. La vista previa usa un canvas que compone fotos públicas con marcas de agua diagonales y repetidas; el original de demostración sigue siendo público. La versión real generará derivados marcados del lado servidor y no entregará originales sin autorización. Ninguna marca de agua es infalible.

## F3B — Base privada
El paquete `manager-app/` prepara un Worker independiente con D1 y Cloudflare Access, sin desplegar ni habilitar por defecto. Revisa `manager-app/README.md` antes de activar el entorno privado. El catálogo público y la demo siguen independientes.

### F4: portal de clientes
`/demo-portal/` shows selection and final delivery using public sample photos, entirely simulated. Private backend candidate and safety constraints are documented in [portal-app/README.md](portal-app/README.md). Not enabled for actual clients.

### F5A: almacenamiento propio
La demo `/demo-storage/` permite revisar proveedores e importación local. Google Drive OAuth y adaptador privado preparados en [storage-app/README.md](storage-app/README.md), desactivados. OneDrive/Dropbox previstos; iCloud como fuente mediante Archivos. Ninguna cuenta ni almacenamiento real contratado.


### F5B: carga y entrega privada
Procesamiento de vistas de 1000 px con marcas repetidas, carga de derivados privados, selección y entrega explícita, con límites de almacenamiento. El procesamiento en dispositivo es el candidato inicial para evitar un plan de CPU de pago; falta validar en Cloudflare real. La demo /demo-storage/ permite probar las marcas localmente. Ver [storage-app/README.md](storage-app/README.md). Flags privados desactivados; no cambios en producción.

### F6A — Recuperación y notificaciones
Reintento por archivo con identidades privadas y verificación, alertas internas de selección, reconexión Drive a la misma carpeta. Aplicar migraciones 0001–0007 solo a D1 dedicado de staging, revisar [STAGING.md](STAGING.md). No se habilitaron servicios reales.

### F6C — recorrido integrado de revisión
La navegación del catálogo incluye `/mis-fotos/` (ES/EN en la entrada). Es una entrada de demostración, no una búsqueda de clientes reales: el código DEMO de un proyecto ficticio creado en `/demo-manager/` funciona en la misma pestaña. Los metadatos de los proyectos creados se conservan en sessionStorage hasta cerrar la pestaña o restablecer la demo, sin fotos privadas, sin transferencia a otros dispositivos y sin escrituras de red. El portal permite confirmar la selección, regresar al Manager y autorizar la entrega de las muestras seleccionadas. Conserva la demo directa con fotos públicas para revisión libre.

El candidato privado permite pegar el token completo como código (sin búsquedas de nombres ni códigos cortos), copiar enlace/código y compartir por WhatsApp o la hoja de compartir del dispositivo. Al crear una galería se abre la gestión de fotos. El enlace privado se muestra una sola vez; guardar antes de cerrar. No incluir el destino de producción en el catálogo antes de validar el Worker real.
