# Manager privado — F3B (candidato, no desplegado)

Worker independiente de la web pública para no cambiar DNS, Pages ni la disponibilidad del catálogo. El backend no contiene credenciales, correos reales ni datos privados. No desplegar con el archivo de ejemplo sin revisar la configuración. Los archivos fuente del candidato pueden estar en el repositorio/preview estático; nunca se guardarán secretos ni datos de cliente allí.

## Implementado
- Autenticación Cloudflare Access RS256: comprobación de firma, emisor, audiencia, expiración y lista de correos en cada petición, incluso antes de servir los activos de interfaz.
- Host exacto permitido, configuración cerrada por defecto, API sin caché ni CORS, validación de origen y JSON, consultas parametrizadas, límite de cuerpo de 4 KiB.
- Creación, edición, archivo reversible y restauración de galerías en preparación; versión optimista para evitar sobrescribir cambios simultáneos; historial de modificaciones en la misma transacción.
- Búsqueda, filtro y guía de seis pasos; preferencia guardada por cuenta en D1. La vista actual devuelve como máximo las últimas 100 galerías.
- Fecha de caducidad prevista: metadato, aún no activa revocación ni elimina archivos.
- El candidato actual incluye selección, entrega y descarga condicionadas a flags deshabilitados. No se crean enlaces privados ficticios ni se aparenta enviar correos.

## Activación staging (pendiente de autorización de identidades y revisión de cuenta)
1. Confirmar lista exacta de correo de Yuli y administradores autorizados; crear una aplicación Access con política restrictiva **antes** de publicar el hostname de pruebas.
2. Crear D1 separado para staging, aplicar las migraciones 0001–0007 en orden y asignar binding DB. Verificar que no usa la base de Sign&Site.
3. Copiar wrangler.example.jsonc a configuración de despliegue no versionada, añadir ruta custom domain exclusivo de staging y bindings; configurar MANAGER_ORIGIN, ACCESS_ISSUER, ACCESS_AUDIENCE, ADMIN_EMAILS. Mantener workers.dev y URLs alternativas desactivadas, assets.run_worker_first=true.
4. Habilitar MANAGER_ENABLED solo después de comprobar la política y el host. No publicar credenciales. Probar desde una cuenta autenticada y otra no autorizada, en móvil y escritorio. Confirmar persistencia y registros de auditoría.
5. Sin producción, R2, suscripciones ni cuotas de pago hasta revisión y autorización.

## F4/F5 — siguiente entrega, dependencias
- Portal de clientes separado del hostname administrativo, enlaces revocables generados por API, sesión con acceso por galería y fecha de caducidad; no utilizar ID de galería como credencial. Vista como cliente solo tras habilitar portal.
- R2 privado, sin dominio público ni r2.dev; originales, vistas previas y finales independientes. Validar tamaño/formato, eliminar metadatos sensibles de derivados, generar en servidor marcas diagonales repetidas y limitar resolución. Nunca enviar originales a clientes antes de autorización. Subida por lotes con progreso y reintentos; evitar duplicados y verificar archivos.
- Selección del cliente validada en servidor; evento persistido y notificación interna con reintentos (sin datos sensibles ni enlaces de acceso en logs).
- Caducidad corta para acceso, política de retención y backup independiente antes de eliminar cualquier imagen; no borrar automáticamente solo por llegar a la fecha.
- Estimar volumen, límite de gastos y método de procesamiento de imágenes antes de activar R2 y servicios de transformación. Verificar plan vigente del proveedor.

## Pruebas
Node 22+ con node:sqlite: node --test manager-app/tests/manager.test.mjs desde raíz. Prueba local contra SQLite real con adaptador D1, JWT real firmado por llave de prueba, denegación por defecto, restricciones de origen, validación, concurrencia, auditoría y preferencia. No equivale a una prueba remota de Cloudflare Access, D1 o despliegue. No usa datos reales.

## Entrenamiento interactivo (sin datos reales)
El módulo compartido de práctica tiene ocho ejercicios con estado aislado en memoria. No puede enviar, descargar, crear galerías reales ni cambiar la base de datos. Solo la preferencia de no mostrar automáticamente se persiste por cuenta en el Manager privado; para la demo se guarda localmente. El archivo de preparación `prepare-training.mjs` copia tres fotos públicas de portafolio al directorio de activos del Worker antes de desplegar; no utilizar imágenes de clientes. Ejecutar desde cualquier directorio con `node manager-app/prepare-training.mjs` desde la raíz del repo. La práctica ilustra el futuro portal/almacenamiento, todavía no activos.

## F6A — recuperación de cargas y avisos
Migrations 0005–0007 add a persisted upload plan with lease, internal notifications and same-account Google reconnection. An interrupted upload can be recovered using the original upload ID. If both private objects exist, the Manager verifies them and commits references without re-upload. Otherwise the user retries with the exact same prepared payload; if the page was closed, the same original and device are needed. The input digest is immutable; a different encoding/device may not match. Uncertain writes remain pending; no automatic deletion. An active lease expires within 15 minutes if the request disappears, preventing parallel retries. This is per-file retry, not byte-range resume.
The first portal selection generates one internal notification atomically. Manager can refresh, open gallery and mark read. No external emails or SMS yet, no recipient data collected. OAuth reconnect preserves the existing folder and requires account permissionId to match, with folder access revalidated.
