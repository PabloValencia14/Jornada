# Jornada PWA — privacidad y despliegue

Aplicación estática e instalable. No usa cuentas, cookies de aplicación, telemetría, CDN, API ni servidor de registros. GitHub Pages recibe únicamente las peticiones HTTP de descarga del código; puede registrar IP y metadatos de acceso como proveedor de alojamiento. El CSP del documento bloquea fetch/XHR/WebSocket y formularios salientes. El service worker almacena solo recursos estáticos, nunca fichajes.

## Seguridad local
- AES-256-GCM mediante Web Crypto, IV aleatorio de 96 bits por operación, clave de datos aleatoria de 256 bits y no extraíble mientras está desbloqueada.
- La contraseña protege esa clave con PBKDF2-HMAC-SHA256 (600.000 iteraciones, sal aleatoria de 128 bits). Sin dependencias criptográficas externas. No es Argon2id.
- IndexedDB solo recibe sobres cifrados (incluidos horarios, notas, descansos y auditoría); guarda una revisión anterior cifrada y evita sobrescrituras concurrentes mediante comparación transaccional de revisión.
- WebAuthn PRF opcional con verificación de usuario; la contraseña sigue siendo el mecanismo de recuperación. Requiere compatibilidad del navegador/autenticador. Passkeys de Apple pueden sincronizarse: no garantizan vinculación física a un solo teléfono.
- Bloqueo al ocultar la app (excepto el diálogo biométrico) y tras tres minutos de inactividad. JavaScript no garantiza borrado inmediato de toda la memoria.
- Solicitud de almacenamiento persistente, sin prometer que iOS la conceda. Copias externas cifradas .jornada y recordatorio semanal. Importación de JSON Android jornada-1/jornada-2; exportación JSON y Excel sin cifrar solo por acción explícita. Instala la PWA antes de registrar datos: Safari puede separar el almacenamiento del navegador y la app instalada.
- No hay recuperación por el desarrollador. Conservar la contraseña y una copia externa. El cifrado no protege frente a código malicioso distribuido por el origen, dispositivo comprometido o usuario desbloqueado. GitHub Pages comparte origen con otros proyectos bajo el mismo github.io: se recomienda un origen dedicado estable antes de producción. No cambiar origen sin exportar e importar.
- No se garantiza persistencia absoluta, copia automática externa, sellado legal ni firma criptográfica de la auditoría.

## Despliegue
El workflow .github/workflows/pwa.yml verifica el modelo, la bóveda, la sintaxis y los flujos de navegador Chromium, genera iconos y publica únicamente los archivos runtime del directorio dist. En Settings > Pages, elegir GitHub Actions como origen de publicación si no está configurado. No se requieren secretos ni base de datos. URL prevista: https://pablovalencia14.github.io/Jornada/

## Desarrollo
Node 22 para pruebas: node --test web/model.test.mjs. Generar iconos con python3 web/generate-icons.py. Servir web/ por localhost para probar (HTTPS en producción). Cambiar el identificador de caché en sw.js en cada actualización del runtime.

## Interfaz
Replica web del diseño Material 3 de Android definido en DESIGN.md: Roboto alojada localmente, iconos, barra inferior y rail desde 700 px, listas abiertas, estados y hojas inferiores. Los selectores de fecha/hora y de archivos mantienen el comportamiento del sistema web/iOS. No se modifica la bóveda.

Los partes confirmados se pueden corregir con un motivo obligatorio: al guardar se retira la confirmación y el historial conserva el antes y el después. Se pueden confirmar de nuevo.
