# Producción en cPanel con MariaDB

La aplicación utiliza **MariaDB 11.4**, NestJS y React. La página actual permanece en `/`, React se publica en `/app/` y la API en `/app/api/v1/`. No se necesita otro dominio, MongoDB remoto ni cambiar el DNS por usar estas subrutas. Esta guía no implica que el hosting ya esté desplegado.

## 1. Crear una base exclusiva

En cPanel → **Manage My Databases**, crear una base nueva, por ejemplo `ritualco_ritualapp`, y un usuario exclusivo con permisos sobre ella. cPanel puede asignar un prefijo distinto: usar siempre el nombre completo que muestre el panel. **No usar ni modificar `ritualco_2025` ni otra base de la página existente.**

Confirmar host y puerto con el panel/proveedor; normalmente son `localhost` y `3306`. La conexión Node es independiente de la sesión con la que phpMyAdmin accede por socket. No abrir acceso remoto general para publicar la aplicación.

En phpMyAdmin, seleccionar únicamente la nueva base y establecer su cotejamiento en `utf8mb4_unicode_ci`. Las tablas y la conexión del backend también especifican `utf8mb4` para tildes, eñes y emojis, aunque el servidor tenga otro valor predeterminado.

## 2. Generar el paquete

Desde la raíz local:

```powershell
pnpm.cmd run package:cpanel
```

Genera `artifacts/cpanel-mariadb-FECHA/` con `frontend/`, `backend/` y esta guía. No usar los paquetes anteriores `cpanel-FECHA` preparados para MongoDB. No se incluyen credenciales, `.env` ni dependencias de Windows.

El backend incluye `schema.sql`, `app.cjs`, `dist/` y un `package.json` de producción con el conector oficial `mariadb`. Mongoose solo permanece en desarrollo para la transferencia y validación de datos antiguos. Las dependencias directas se fijan a las versiones instaladas localmente; conservar el lockfile que genere la instalación del servidor.

## 3. Configurar Node.js en cPanel

| Campo | Valor |
| --- | --- |
| Node.js | 22.24.0, disponible en el panel mostrado |
| Modo | Production |
| Raíz de aplicación | ritual-api |
| Dominio | ritualcoffeelab.com |
| Ruta | /app/api |
| Archivo de inicio | app.cjs |

Variables privadas de la aplicación:

| Variable | Valor |
| --- | --- |
| NODE_ENV | production |
| API_MOUNT_PATH | /app/api |
| AUTH_ALLOWED_ORIGINS | https://ritualcoffeelab.com |
| AUTH_SESSION_TTL_SECONDS | 28800 |
| DB_HOST | host confirmado por el proveedor |
| DB_PORT | 3306, si el proveedor lo confirma |
| DB_DATABASE | nombre completo de la nueva base |
| DB_USER | usuario exclusivo asignado a esa base |
| DB_PASSWORD | contraseña privada de ese usuario |

El origen permitido no lleva `/app`. `PORT` no es un puerto público que debas abrir: Passenger administra el socket del proceso. No ejecutar el servidor con una terminal permanente además de Passenger.

## 4. Subir e inicializar

Respaldar previamente los archivos del sitio existente y su `.htaccess`. Si `/public_html/app` ya existe con otra aplicación, revisar antes de sobrescribirla.

1. Subir el contenido de `backend/` a `/home/ritualco/ritual-api/`, **fuera de `public_html`**.
2. Ejecutar **Run NPM Install** con Node 22, o activar el entorno Node que indique cPanel y ejecutar `npm install --omit=dev` desde esa carpeta. No reemplazar el enlace `node_modules` de CloudLinux con archivos de Windows.
3. En phpMyAdmin, seleccionar **la nueva base vacía**, entrar en Importar y cargar `backend/schema.sql`. No importarlo desde la vista global ni sobre la base actual. Alternativa por terminal dentro del entorno Node: `npm run db:prepare -- --apply`. La CLI rechaza una base que ya contiene tablas sin el registro de migraciones de esta aplicación.
4. La API no sincroniza ni crea tablas automáticamente al arrancar. El esquema debe estar preparado antes de iniciar.
5. Cargar los datos mediante el procedimiento de [migración](migracion-mariadb.md). No ejecutar la importación del PDF antes de transferir MongoDB si se conservarán sus datos: la transferencia exige un destino vacío.
6. Si la base no tiene usuarios, crear el primer administrador desde una terminal interactiva: `npm run users:create-admin -- --allow-production`. Introduce nombre, username, correo y contraseña oculta. No existen credenciales predeterminadas ni registro público de administradores.
7. Subir el contenido de `frontend/`, incluyendo su `.htaccess`, a `/home/ritualco/public_html/app/`. Conservar la carpeta `app/api` y los bloques de Passenger que cree cPanel. No reemplazar `public_html/.htaccess`: el archivo incluido corresponde exclusivamente a `public_html/app/.htaccess` y excluye la ruta `api` del fallback React.
8. Confirmar HTTPS y reiniciar únicamente la nueva aplicación desde cPanel.

Si el sitio actual intercepta `/app` con reglas del `.htaccess` principal, revisar esas reglas concretas antes de modificarlas. Las directivas Apache y el comportamiento de Passenger deben verificarse en este hosting; las pruebas locales no reemplazan esa comprobación.

## 5. Verificar y respaldar

- `/`: la página anterior continúa funcionando.
- `/app/` y recarga de `/app/menu`: React y sus recursos funcionan.
- `/app/api/v1/menu/categories` y `/app/api/v1/menu/products?limit=50`: JSON con los registros de MariaDB.
- Login, consulta de sesión, logout, permisos, CSRF y cookies HttpOnly/Secure.
- El manifest y service worker quedan dentro de `/app/`; el fallback offline no devuelve HTML para la API.

Las sesiones vencen por fecha en cada consulta, sin depender de una tarea programada. Para limpiar las filas expiradas, configurar un cron usando el ejecutable Node del entorno cPanel: `node /home/ritualco/ritual-api/dist/database/sql/cli.js sessions:clean --apply`. Ese proceso necesita también sus variables DB: el cron no necesariamente hereda las variables del panel. Si no se configura, las sesiones expiradas siguen siendo inválidas y las filas permanecen hasta su limpieza.

Configurar respaldos periódicos de MariaDB y comprobar su restauración. Una copia de archivos del frontend/backend no contiene los datos. Retirar la nueva publicación implica detener solo esta aplicación y restaurar sus archivos específicos; conservar la página principal y su base intactas.

## Referencias

- [CloudLinux: Node.js y adaptador CommonJS para ESM](https://docs.cloudlinux.com/cloudlinuxos/cloudlinux_os_components/#node-js-selector).
- [Passenger: aplicaciones en subrutas](https://www.phusionpassenger.com/docs/advanced_guides/deployment_and_scaling/apache/deploy/node/).
- [cPanel: administración de bases MySQL/MariaDB](https://docs.cpanel.net/cpanel/databases/mysql-databases/).
