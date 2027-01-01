# Yuli Visuals
Sitio estático bilingüe de fotografía y video. Sin backend, dependencias de ejecución, base de datos ni sistema de pagos. El formulario prepara localmente un mensaje; el visitante debe enviarlo personalmente por Instagram.

## Estructura
- `index.html`: contenido, servicios, portafolio y reserva.
- `css/site.css`: estilos responsivos, temas y accesibilidad.
- `js/theme-init.js`: tema antes de pintar.
- `js/main.js`: navegación, tema, galería y reproducción.
- `js/language.js`, `js/translations.js`: traducción ES/EN.
- `js/booking.js`: preparación del mensaje y copiado local.
- `assets/`: materiales originales.
- `_headers`, `robots.txt`, `sitemap.xml`: seguridad y SEO.

## Desarrollo
Desde raíz: `python -m http.server 8000` y abrir http://localhost:8000.
Para probar: `python tests/static.py`, `pip install playwright==1.51.0`, `python -m playwright install chromium`, `python tests/smoke.py`.
El pipeline de GitHub ejecuta estas pruebas en staging/main. Revisar los cambios en el preview de Cloudflare antes de fusionar a main. La rama main alimenta producción.

## Mantenimiento
Actualizar contenido comercial solo con autorización de Yuli. Conservar originales y comprobar derechos de publicación de fotos y videos; no borrar activos antiguos hasta confirmar que ninguna URL externa los usa. No añadir secretos al repositorio público. Si se añade envío directo, pagos, analítica o cuentas, diseñar backend y revisar privacidad previamente.
