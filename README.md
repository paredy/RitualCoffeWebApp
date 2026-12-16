# Ritual Coffee — PWA y sistema de gestión

Aplicación web progresiva (**PWA**) para una cafetería. Incluye un sitio público donde los clientes consultan información y menú, y un área para baristas desde la que, cuando estén implementadas esas funcionalidades, podrán administrar productos y registrar/gestionar las órdenes del día.

> **Persistencia actual: MariaDB 11.4.** El backend usa NestJS/Fastify y el conector oficial `mariadb`; el frontend conserva React/Vite y sus contratos de API. Seguir la [guía de migración](docs/migracion-mariadb.md) para configurar DB_*, preparar las tablas y transferir los datos anteriores. Los esquemas MongoDB restantes solo se usan para validar la transferencia inicial. No usar la base de la página existente (`ritualco_2025`).

Consulta la [documentación completa de endpoints y seguridad](docs/api-endpoints.md), con contratos, permisos y pruebas en Apidog.

La API incluye consulta pública de categorías y productos publicados/disponibles mediante
`GET /api/v1/menu/categories`, `GET /api/v1/menu/products` y `GET /api/v1/menu/products/:slug`.
Consulta los parámetros, respuestas y reglas de publicación en [la guía de endpoints públicos](docs/endpoints-publicos.md).
El menú público y los destacados de portada consumen los datos reales de estos endpoints,
con categorías dinámicas, paginación completa y estados de carga, error y lista vacía.
No muestran productos de ejemplo cuando falla la consulta pública.

El backend incluye `POST /api/v1/auth/login`, `GET /api/v1/auth/me` y
`POST /api/v1/auth/logout`. Consulta [el contrato de autenticación e integración para frontend](docs/autenticacion.md).
Para crear el primer administrador local: `pnpm.cmd --dir apps/api users:create-admin`.

Para crear categorías desde la API: `POST /api/v1/barista/categories`, con cookie de sesión,
origen autorizado y `X-CSRF-Token`. Body mínimo: `name` y `slug`; respuesta `201`.
Los pasos completos están en [la guía de autenticación y Apidog](docs/autenticacion.md#crear-una-categoría-desde-apidog).

Los métodos `POST`, `PUT`, `PATCH` y `DELETE` bajo `/api/v1/barista/products` también
exigen cookie de sesión, origen autorizado y `X-CSRF-Token`. Consulta
[cómo probar productos en Apidog](docs/autenticacion.md#administrar-productos-desde-apidog).

Los tipos de café publicados se consultan con `GET /api/v1/coffee-types`.
Su creación, actualización, publicación y eliminación bajo `/api/v1/barista/coffee-types`
requieren sesión, origen permitido y CSRF. Consulta [la guía de Coffee Types para Apidog](docs/coffee-types.md).

El panel del personal incluye **Tipos de café** en `/barista/coffee-types`, para baristas
y administradores. Su `GET /api/v1/barista/coffee-types` privado incluye publicados y borradores;
la pantalla permite crear, editar, publicar/inactivar y eliminar con confirmación.

## 1. Funciones previstas

La capa MariaDB incluye usuarios, sesiones, categorías, productos, tipos de café, pedidos, facturas y auditoría, con tablas relacionadas para variantes, extras e ítems. Consulta [el modelo y la migración MariaDB](docs/migracion-mariadb.md).
Para preparar las tablas en una base nueva y exclusiva: `pnpm.cmd --dir apps/api db:prepare --apply`.
Los modelos cuentan con servicios y endpoints de lectura para el menú público. La gestión de pedidos sigue pendiente.

**Vista pública (sin login)**
- Página de inicio e información de la cafetería.
- Menú con categorías, productos, precios y disponibilidad.
- Los clientes **no crean pedidos**.

**Vista barista (requerirá autenticación)**
- Iniciar sesión.
- Añadir, editar, mostrar/ocultar y desactivar artículos del menú.
- Crear órdenes manualmente y gestionar sus estados durante el día.

El diseño visual se implementará a partir del prototipo de Figma de Ritual Coffee. La API deberá validar permisos; ocultar una ruta en React no constituye seguridad.

## 2. Tecnologías

| Área | Tecnología |
| --- | --- |
| Monorepositorio | pnpm Workspaces |
| Frontend | React, TypeScript, Vite |
| Estilos | Tailwind CSS v4 |
| Navegación | React Router |
| Backend | NestJS, Fastify, TypeScript (ESM) |
| Pruebas backend | Vitest |
| Base de datos | MariaDB 11.4 (local y cPanel) |
| Acceso a datos | Conector oficial `mariadb`, SQL parametrizado y transacciones |
| Configuración API | `@nestjs/config` |

El desarrollo local usa `infrastructure/compose.mariadb.yaml`. La publicación prevista es cPanel bajo `/app/`; consultar [la guía de despliegue](docs/despliegue-cpanel.md).

## 3. Estructura del repositorio

```text
RitualCoffeWebApp/
├── apps/
│   ├── web/                       # Frontend React
│   │   ├── public/                # Assets públicos
│   │   └── src/
│   │       ├── app/
│   │       │   ├── router.tsx
│   │       │   └── layouts/
│   │       │       ├── PublicLayout.tsx
│   │       │       └── BaristaLayout.tsx
│   │       ├── features/          # Módulos de interfaz (se amplían luego)
│   │       ├── App.tsx
│   │       ├── main.tsx
│   │       └── index.css
│   └── api/                       # Backend NestJS
│       ├── src/
│       │   ├── app.module.ts      # Configuración y módulo MariaDB
│       │   └── main.ts            # Arranque Fastify; prefijo /api/v1
│       ├── test/
│       ├── .env.example
│       └── package.json
├── packages/
│   └── contracts/                 # Tipos/contratos compartidos (pendiente)
├── infrastructure/
│   ├── compose.mariadb.yaml       # MariaDB de desarrollo (3308)
│   └── .env.example
├── .gitignore
├── package.json                   # Scripts principales
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

Git puede no mostrar carpetas vacías, como `packages/contracts`.

## 4. Requisitos para un equipo nuevo

Entorno recomendado: **Windows 10/11 con PowerShell y Visual Studio Code**. En Linux/macOS cambian algunos comandos de terminal.

Instalar:

1. **Git** y acceso a GitHub (invitación aceptada al repositorio privado).
2. **Node.js 22.x** (versión utilizada durante la configuración inicial: `22.22.0`).
3. **pnpm 10.x** (versión utilizada inicialmente: `10.34.7`).
4. **Docker Desktop** con motor de **contenedores Linux** y WSL 2 operativo en Windows.
5. **Visual Studio Code** (recomendado, no obligatorio).

Comprobar desde PowerShell:

```powershell
git --version
node -v
npm -v
pnpm -v
docker info
docker compose version
```

Si `pnpm` no existe, probar `corepack --version`. La activación global de Corepack puede fallar con `EPERM` al escribir en `C:\Program Files\nodejs`; como alternativa, con Node instalado:

```powershell
npm install -g pnpm@10
pnpm -v
```

No hace falta instalar MariaDB directamente en Windows. Si `docker info` no muestra la sección `Server`, iniciar Docker Desktop y esperar a que su motor esté activo.

## 5. Clonar el repositorio e instalar dependencias

En PowerShell:

```powershell
git clone https://github.com/paredy/RitualCoffeWebApp.git
cd RitualCoffeWebApp
pnpm install
```

> **Nota para colaboradores:** ejecutar estos pasos una vez que la rama de configuración inicial haya sido integrada a `main`. Si todavía está en un Pull Request, cambiar a su rama antes de instalar:
>
> `git fetch origin` y `git switch --track origin/chore/project-setup` (solo si existe en remoto).

`pnpm install` instala las dependencias de todos los proyectos del workspace. **No subir** `node_modules` al repositorio y **sí versionar** `pnpm-lock.yaml`.

## 6. Configurar MariaDB local

Los pasos completos y el procedimiento para conservar los datos anteriores están en [migración a MariaDB](docs/migracion-mariadb.md).

En un equipo nuevo, copiar `infrastructure/mariadb.env.example` como `infrastructure/mariadb.env` y definir contraseñas privadas distintas para root y la aplicación. No reemplazar un archivo privado ya configurado.

```powershell
docker compose --env-file infrastructure/mariadb.env -f infrastructure/compose.mariadb.yaml up -d
pnpm.cmd --dir apps/api db:prepare --apply
```

MariaDB de desarrollo utiliza `127.0.0.1:3308`, base `ritual_coffee` y usuario `ritual_app`. Los datos persisten en un volumen propio. El backend y sus comandos leen las variables DB_* del archivo local como alternativa fuera de producción; las variables del proceso y de `apps/api/.env` tienen prioridad. El `.env` existente no se sobrescribe durante la migración.

Si tienes datos anteriores de MongoDB, transferirlos **antes de crear usuarios o importar productos** en el destino, siguiendo la guía. MongoDB y su contenedor pueden conservarse mientras se verifica el corte. Si empiezas con una base vacía, crear un administrador con `users:create-admin` y cargar el menú con `menu:import --apply`.

No usar el puerto 3307 ni `ritual_coffee_test` para desarrollo: corresponden a las pruebas aisladas. No borrar volúmenes ni usar `--remove-orphans` para resolver avisos de Compose: el contenedor MongoDB anterior debe conservarse hasta aceptar la transferencia.

## 7. Arrancar frontend y backend

Abrir **dos terminales** en la raíz del proyecto:

**Terminal 1 — API**

```powershell
pnpm dev:api
```

Abrir `http://localhost:3000/api/v1`: actualmente devuelve `Hello World!`.

También puedes consultar `http://localhost:3000/api/v1/menu/categories` y
`http://localhost:3000/api/v1/menu/products`. Si la base está vacía, ambos listados devolverán
`data: []`; las pruebas generan sus datos únicamente en la base aislada de pruebas.

**Terminal 2 — Web**

```powershell
pnpm dev:web
```

Abrir `http://localhost:5173/`.

Rutas configuradas actualmente:

| Ruta | Pantalla |
| --- | --- |
| `/` | Inicio público |
| `/menu` | Menú público desde la API |
| `/login` | Inicio de sesión por username |
| `/barista` | Área del personal, requiere sesión |
| `/barista/menu` | Gestión del menú |
| `/barista/coffee-types` | Gestión de tipos de café |
| `/barista/users` | Gestión de usuarios; su API exige administrador |
| `/barista/orders` | Pantalla de órdenes; su gestión real sigue pendiente |

Detener cada servidor con `Ctrl + C`. Docker puede seguir activo cuando se cierran las terminales.

## 8. Compilar y ejecutar pruebas

Para limpiar y volver a compilar backend y frontend con un solo comando:

```powershell
pnpm.cmd run rebuild
```

Usa `run rebuild` porque `pnpm rebuild` es un comando interno del gestor de paquetes.
También puedes ejecutar `pnpm.cmd clean` para eliminar únicamente las salidas de compilación
y las cachés de TypeScript, o `pnpm.cmd build` para compilar ambas aplicaciones sin limpieza previa.
La limpieza conserva dependencias, archivos `.env` y datos de MariaDB y MongoDB. Detén los servidores
en ejecución con `Ctrl + C` antes de limpiar. En PowerShell, `pnpm.cmd` evita posibles bloqueos
de `pnpm.ps1` por la política de ejecución de scripts.

Desde la raíz:

```powershell
pnpm build:web
pnpm build:api
pnpm --dir apps/api test
pnpm --dir apps/api test:e2e
```

Las pruebas unitarias cubren esquemas, validaciones, autenticación y la independencia de Mongoose en producción. Las e2e usan Fastify y MariaDB, verifican transferencia, rollback, persistencia, permisos, endpoints y sesiones en la base local aislada `ritual_coffee_test`, y eliminan únicamente sus propias filas. Sus credenciales y requisitos se explican en [la guía MariaDB](docs/migracion-mariadb.md).

## 9. Comandos de Docker útiles

Desde la raíz:

```powershell
# Ver contenedores
docker ps

# Consultar logs de MariaDB
docker logs ritual-coffee-mariadb --tail 100

# Detener MariaDB sin borrar el volumen
docker compose --env-file infrastructure/mariadb.env -f infrastructure/compose.mariadb.yaml down

# Volver a arrancar MariaDB
docker compose --env-file infrastructure/mariadb.env -f infrastructure/compose.mariadb.yaml up -d
```

**Nunca ejecutar `docker compose down -v` sin autorización y copia de seguridad:** la opción `-v` elimina los volúmenes gestionados por Compose y puede destruir los datos locales.

## 10. Git y colaboración entre dos desarrolladores

`main` será la rama compartida estable. Después de integrar la configuración inicial:

```powershell
git switch main
git pull origin main
git switch -c feature/nombre-de-funcionalidad
```

Al terminar cambios:

```powershell
git add .
git status
git commit -m "feat: describir cambio"
git push -u origin feature/nombre-de-funcionalidad
```

Crear un **Pull Request** hacia `main`, pedir revisión del otro desarrollador y ejecutar compilaciones y pruebas antes de fusionarlo. Usar una **rama por funcionalidad**, no una rama permanente por persona.

Antes de cualquier commit, verificar:

```powershell
git check-ignore -v apps/api/.env
git check-ignore -v infrastructure/.env
git diff --cached --name-only
```

No subir contraseñas, archivos `.env`, `node_modules`, `dist`, ni `*.tsbuildinfo`. Los `.env.example` deben contener exclusivamente valores de ejemplo.

## 11. Problemas frecuentes

| Síntoma | Revisión sugerida |
| --- | --- |
| `pnpm` no se reconoce | Instalar `pnpm@10` y reiniciar terminal |
| `docker info` no conecta al motor | Abrir Docker Desktop y comprobar contenedores Linux/WSL 2 |
| Puerto `3308` ocupado | Ver procesos y contenedores existentes antes de cambiar puertos |
| Error de conexión MariaDB | Confirmar DB_HOST/PORT/DATABASE/USER/PASSWORD y preparar las tablas; no usar la base de la página anterior |
| `.env: not found` | Ejecutar comandos desde la carpeta correcta; el backend usa `apps/api/.env` |
| Puerto `3000` o `5173` ocupado | Detener proceso previo y revisar el puerto real que anuncia cada servidor |
| Vite no reconoce `@theme` en VS Code | Instalar Tailwind CSS IntelliSense; si Vite compila, puede ser solo aviso del editor |
| Recargar `/menu` en producción devuelve 404 | Configurar fallback SPA en el servidor web (durante desarrollo Vite lo maneja) |

## Importar el menú del PDF

La [guía de importación del menú](docs/importar-menu-pdf.md) explica cómo validar los 41 productos, simular la carga y aplicar únicamente registros faltantes conservando los datos existentes.

## Despliegue en cPanel

Consultar la [guía de despliegue bajo `/app/`](docs/despliegue-cpanel.md). `pnpm.cmd run package:cpanel` prepara frontend y backend en `artifacts/` sin credenciales; la nueva base MariaDB de producción se crea desde cPanel.

## 12. Próximas etapas

1. Diseñar e implementar los componentes reales desde Figma.
2. Conectar el frontend con la autenticación existente y añadir autorización al futuro CRUD privado.
3. Implementar categorías/productos, visibilidad y disponibilidad.
4. Implementar creación y estados de órdenes, preservando precios históricos.
5. Completar la PWA instalable (manifest, service worker, políticas de caché).
6. Pruebas de integración y despliegue en el servidor físico existente.

**Política de seguridad:** hasta implementar la autenticación y los permisos, las rutas administrativas son únicamente demostrativas. No publicar operaciones administrativas abiertas en internet.
