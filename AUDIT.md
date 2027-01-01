# Auditoría técnica — 1 de enero de 2027

Base revisada: main d54ef3249410290d71bef0a050c6f387e87b8003. Repositorio con 79 archivos: 78 activos y un HTML monolítico de 1.322 líneas. Inventario: 57,472,846 bytes en Git; 37 activos referenciados (32,135,660 bytes sumados, **no** transferencia inicial), 41 activos no referenciados por el HTML. El mayor video referenciado pesa 14.9 MB. No se eliminan archivos porque pueden existir enlaces externos. No se modificaron los binarios.

## Hallazgos y medidas
| Prioridad | Hallazgo | Cambio en staging |
|---|---|---|
| Alta | SEO social enlazaba al despliegue histórico de Vercel, sin canonical | Dominio real, canonical, sitemap y robots |
| Alta | Navegación móvil oculta sin sustitución | Menú desplegable, Escape, aria-expanded y enlaces accesibles |
| Alta | Formulario cliente sin servidor; fallback podía afirmar copia sin comprobarla | Mensaje local, estado de copia real o selección manual, sin envío por HTTP, límite de campos |
| Alta | Sin cabeceras declaradas ni pruebas en repositorio | CSP sin scripts inline, protección de iframe y tipos, permisos restringidos, pruebas estáticas y de navegador |
| Media | Carrusel duplicaba imágenes y ejecutaba requestAnimationFrame continuamente | Scroll nativo por teclado/touch y botones; sin autoplay |
| Media | Código de estructura, presentación y lógica acoplado | HTML, CSS y módulos JS independientes, sin framework ni build |
| Media | Idioma incompleto en atributos, resultado no seguía cambio de idioma | Atributos traducibles, estado accesible, idioma válido, regeneración del mensaje |
| Media | Sin documentación ni CI; main sin protección reportada | README y validación en GitHub Actions; protección pendiente |
| Media | Portafolio pesado y videos simultáneos posibles | Lazy-loading de fotos adicionales, videos mantienen preload=none, pausa de otros videos |
| Baja | FAQ antes de reserva, sin enlace de salto | FAQ al final, navegación de teclado, respeto a movimiento reducido |

## Pendientes antes de publicar
- Verificar pipeline y preview actualizado en Cloudflare; Safari/iOS y Android requieren validación física. En entorno local solo se ejecutaron comprobaciones estáticas (Chromium no disponible). Primera ejecución CI aprobó análisis estático y sintaxis, pero la instalación de Chromium falló en ubuntu-latest (26.04); runner corregido a ubuntu-24.04. En preview e7fca00 se comprobó navegación renderizada, generación del mensaje ficticio en ES/EN mediante teclado, cambio de tema, copia confirmada y canonical. No se envió ningún DM.
- Revisar aspecto con medios y fuentes reales, métricas Lighthouse/transferencia, textos alternativos y subtítulos de videos con Yuli; no declarar certificación de accesibilidad.
- Confirmar texto de precios, paquetes, condiciones de reserva/cancelación, consentimiento de modelos (incluidos menores) y derechos de música/fotos. No se redacta política legal definitiva sin conocer sus prácticas. El sitio usa fuentes externas y enlaces a redes sociales; no hay servidor de reservas en este repo.
- Configurar protección de main y política de previews por separado. No tocar DNS, correo, hosting antiguo ni registros de migración hasta terminar la ventana de verificación. Respaldo DNS previo revisado; no es configuración para restaurar directamente.
- Considerar optimización visual de imágenes/video (WebP/AVIF, encodings, variantes), limpieza de 41 activos no referenciados y política de backups, tras contrastar derechos, calidad y enlaces. No se ha medido velocidad real.
- SEO bilingüe indexable por URL independiente puede ser una fase posterior; actualmente idioma es cliente y canonical es una página.

No se modifica producción en este cambio; la aprobación de publicación es posterior a pruebas.

## F1/F2 — Candidato de catálogo y presentación
Restaurada la cinta infinita por solicitud de Yuli, con desplazamiento nativo, controles y suspensión fuera de pantalla. Las repeticiones reutilizan las mismas imágenes; no crean archivos nuevos. Portafolio filtrable con visor, hero basado en dos fotografías ya publicadas, orden comercial de secciones, CTA para cada paquete y formulario prioritario. Sin backend, envíos ni precios inventados. No se añadieron fotos de archivos no revisados. La compresión de archivos originales queda pendiente de medir y aprobar calidad.
