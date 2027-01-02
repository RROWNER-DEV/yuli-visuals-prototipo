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


## F3A — Manager de demostración
F1/F2: pruebas Chromium y WebKit aprobadas (run 53214716957); Ricardo confirmó la corrección táctil en su dispositivo. La cinta usa un track transformado que separa gesto táctil y desplazamiento nativo. El candidato F3A incorpora `/demo-manager/` (noindex) con datos ficticios, filtrado, búsqueda, alta de ejemplos, flujo de preparación → selección → lista → entregada, vista ilustrativa y restablecimiento. Cambios solo en memoria, sin datos persistentes, envíos, subida ni descarga. Las fotografías de muestra son activos de portafolio ya publicados; la marca de agua es visual, no protege originales ni pretende hacerlo. No fusionar ruta demo al sitio de producción como panel real.

### Diseño propuesto para F3B/F4/F5 (sujeto a aprobación)
- Manager real: acceso privado (Yuli, y Ricardo si Yuli autoriza), autenticación verificada del lado servidor, roles mínimos; las acciones se validan en API, no en la interfaz.
- D1 o base de datos equivalente: galerías, activos, estados, selección, permisos, auditoría. Identificadores aleatorios y controles por galería. Nunca almacenar binarios en Git ni poner originales bajo rutas públicas.
- Almacenamiento de objetos privado, con credenciales del lado servidor; originales y finales separados de derivados con marca de agua incorporada físicamente. Carga verificable, límites, validación de formato; acceso autenticado y URLs firmadas de corta duración para autorizados. No usar una marca CSS como protección real.
- Cliente: enlace de alta entropía y verificación de acceso, revocación y caducidad, selección de imágenes y desbloqueo explícito por Yuli para descarga de finales. Sin datos reales en previews públicos. No confiar en el nombre del cliente como secreto.
- Antes de activar infraestructura con gastos: confirmar volumen de sesiones/archivos, plazo de retención, método de respaldo independiente, costos y política de privacidad con Yuli; no se contratan servicios en F3A.


### F3A — Guía y marca de agua iteradas
Guía de seis pasos en modal nativo con resaltado de controles, progreso, navegación anterior/siguiente/cerrar y preferencia local de no mostrar automáticamente (solo esa clave, sin persistencia de datos ficticios). Reapertura manual disponible. La vista de cliente compone en canvas de 600×600 una cuadrícula diagonal y escalonada de marcas translúcidas YULI VISUALS, físicamente dibujadas en sus píxeles; los activos fuente son públicos y se cargan en navegador exclusivamente en esta demo. El producto real debe generar derivados del lado servidor sin exponer los originales y ofrecer descarga final únicamente tras autorización. No se garantiza imposibilidad de eliminación de marcas.

## F3B — Candidato del Manager privado
Paquete independiente manager-app con Worker, autenticación Access criptográficamente verificada, migración D1, CRUD limitado a preparación y archivo reversible, auditoría, guía persistente por cuenta, caducidad prevista. Pruebas locales con SQLite y JWT de prueba. No activado en Cloudflare; pendiente confirmar correos/roles y configurar hostname/Access/D1 de staging separado. F4/F5 todavía no entregan fotos, enlaces ni notificaciones reales.

## F3B — Entrenamiento práctico
Sustituida la guía expositiva por ocho acciones en simulador local: bandeja, alta, carga de tres fotos públicas con progreso, marca de agua, enlace ficticio, selección de cliente, entrega/descarga simulada, búsqueda, archivo y restauración. Estado de ejercicios solo en memoria; no toca las galerías ni llama a las APIs. Únicamente la preferencia de ocultar la guía puede guardarse separadamente. El Manager privado reutiliza el módulo; las fotos de la práctica se copian de activos públicos antes de desplegar el Worker.

## F4 — Portal de clientes (2027-01-01)
Demo selection, preview viewer, repeated watermark, favorite limit, confirmation and simulated final download. Public photos only. Private candidate Worker and D1 migration for scoped assets, hashed grants/sessions and final download gating. Manager issuance/revocation endpoints gated off. No actual client data, deployment of private workers, paid storage or production changes. Next F5: private derivative processing/upload, Manager integration, approval, retention and deployment tests. See portal-app/README.md.

## F5A — Almacenamiento propio / BYOS
Se corrigió el canvas residual del visor al cerrar (fallo del test F4). Demo de configuración y selección local de archivos, no subida real. Adaptadores de Google Drive y R2, OAuth con scope drive.file, PKCE/estado vinculado al actor, credenciales cifradas, integridad de derivados y referencias privadas. OneDrive/Dropbox previstos; iCloud desde Archivos. Sin activación ni gastos. Pendiente F5B: procesamiento servidor, carga real, prueba con cuenta autorizada, permisos, cuotas y publicación privada. Ver storage-app/README.md.

## F5B — Candidato de carga, marcado y entrega
Procesamiento JPEG del servidor y modo dispositivo (propuesto para evitar CPU de pago), límites de bytes/dimensiones, hash y separación de vistas/finales, reserva idempotente, cuota, referencias privadas Google/R2, transiciones explícitas, selección y enlace revocable. Las marcas se incorporan a los píxeles de la vista. La modalidad dispositivo confía en el Manager autenticado y no certifica la marca a nivel de píxeles. Pruebas locales de flujo completo y adaptadores, sin cuentas reales. Demo de vistas locales; falta validación de Cloudflare, OAuth real, recuperación de cargas parciales, limpieza/retención, notificaciones y límites de abuso. No se activa ningún servicio ni se toca producción.

### F5B — Corrección de resolución móvil
El límite inicial de 12 000 000 píxeles excluía incluso 4032×3024. En dispositivo se admite hasta 52 MP / 10000 px y 50 MiB de entrada; la prueba solo genera el derivado de 1000 px sin canvas final de gran tamaño. La carga privada conserva la resolución si el dispositivo logra codificarla; no reduce silenciosamente ni altera originales. El servidor mantiene su límite de decodificación de 12 MP; valida dimensiones de derivados del dispositivo por separado. Se distinguen errores de formato, resolución, tamaño y procesamiento. Pendiente validar dispositivos reales y fotos profesionales de alta resolución antes de activar cargas.

## F6A — Recovery, internal notifications and OAuth reconnection
F5B mobile regression passed CI run 53239551807 (Chromium/WebKit) and Ricardo confirmed 4032×3024 on physical iPhone. New migrations 0005–0007: stable Google file IDs, role hash/size plan, lease, idempotent retries and recovery of completed external writes; block edit/publication while pending. Manager workflow supports checking and resuming a pending job. Selection notification is transactionally inserted once; no email/SMS. Reconnect requires same provider identity and same folder, retains old token on mismatch. No provider or production actions. Need actual Cloudflare/Google staging identity, dedicated D1 and Workers, exact Access and OAuth configuration, no paid plan, real CPU/transfer tests and safe retention/recovery policy. 
