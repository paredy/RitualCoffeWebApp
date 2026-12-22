> Persistencia migrada a MariaDB. Las rutas y contratos se conservan. Ver [configuracion y migracion](migracion-mariadb.md); las sesiones ya no dependen de indices TTL.

# Ritual Coffee: documentación completa de la API

Fecha de revisión: 29 de noviembre de 2026. Describe el código actual del backend, no funciones previstas.

## 1. Entorno y convenciones

- Backend: Node.js, TypeScript, NestJS y Fastify; MariaDB 11.4 con el conector oficial mariadb.
- Base local: `http://localhost:3000/api/v1`. `PORT` cambia el puerto; el arranque actual escucha en `127.0.0.1`.
- Frontend: React, Vite, TypeScript, Tailwind CSS y React Router. Su integración con la autenticación sigue pendiente.
- Entradas de escritura: JSON. Las imágenes son direcciones/rutas de texto, no archivos subidos.
- Los identificadores de respuesta se llaman `id`, son cadenas y no deben confundirse con `slug`.
- Los ejemplos usan identificadores y credenciales ficticios. Sustituye `<id>`, `<slug>` y `<csrfToken>` por tus valores.
- Una tabla existente en MariaDB no implica que tenga un endpoint.

Para iniciar solamente el backend, desde la raíz y con MariaDB encendido:

```powershell
pnpm.cmd dev:api
```

Para preparar tablas/índices o crear el primer administrador local, cuando corresponda:

```powershell
pnpm.cmd --dir apps/api db:prepare --apply
pnpm.cmd --dir apps/api users:create-admin
```

La creación de administrador es un comando interactivo, no un endpoint. Pide nombre, username,
email de contacto y contraseña confirmada de 12–128 caracteres; no muestra la contraseña.
No sobrescribe un administrador existente. En producción exige `--allow-production` explícito.

## 2. Inventario de endpoints

Todas las rutas de esta tabla incluyen `/api/v1` al usarlas. Las privadas admiten personal activo
con los roles actuales `admin` y `barista`; no se distingue entre ellos para las operaciones del catálogo.

| Método | Ruta | Seguridad | Éxito |
| --- | --- | --- | --- |
| GET | `/` | Pública | 200, texto de plantilla |
| POST | `/auth/login` | Origen permitido; no requiere sesión ni CSRF previo | 200 |
| GET | `/auth/me` | Cookie de sesión válida | 200 |
| POST | `/auth/logout` | Sesión + origen + CSRF | 204, sin cuerpo |
| GET | `/menu/categories` | Pública | 200 |
| GET | `/barista/categories` | Cookie de sesión válida | 200 |
| POST | `/barista/categories` | Sesión + origen + CSRF | 201 |
| PUT | `/barista/categories/:id` | Sesión + origen + CSRF | 200 |
| PATCH | `/barista/categories/:id/toggle-active` | Sesión + origen + CSRF | 200 |
| DELETE | `/barista/categories/:id` | Sesión + origen + CSRF | 200 |
| GET | `/menu/groups` | Pública | 200 |
| GET | `/barista/menu-groups` | Cookie de sesión válida | 200 |
| PUT | `/barista/menu-groups/:id` | Sesión + origen + CSRF | 200 |
| GET | `/menu/products` | Pública | 200 |
| GET | `/menu/products/:slug` | Pública | 200 |
| POST | `/barista/products` | Sesión + origen + CSRF | 201 |
| PUT | `/barista/products/:id` | Sesión + origen + CSRF | 200 |
| PATCH | `/barista/products/:id/toggle-availability` | Sesión + origen + CSRF | 200 |
| DELETE | `/barista/products/:id` | Sesión + origen + CSRF | 200 |
| GET | `/coffee-types` | Pública | 200 |
| GET | `/barista/coffee-types` | Cookie de sesión válida | 200 |
| POST | `/barista/coffee-types` | Sesión + origen + CSRF | 201 |
| PUT | `/barista/coffee-types/:id` | Sesión + origen + CSRF | 200 |
| PATCH | `/barista/coffee-types/:id/publication` | Sesión + origen + CSRF | 200 |
| DELETE | `/barista/coffee-types/:id` | Sesión + origen + CSRF | 200 |

`201 Created` indica creación de un recurso; `200 OK`, una operación correcta con respuesta;
`204 No Content`, éxito sin contenido. Todos son códigos de éxito. El método POST no implica
siempre 201: login devuelve 200 y logout, 204.

## 3. Seguridad y configuración

### 3.1 Sesiones y permisos

La autenticación usa sesiones persistentes en MariaDB. No utiliza JWT, Bearer, Basic Auth
ni refresh tokens. El usuario inicia sesión con `username`, no con email.

El servidor crea un identificador aleatorio de 256 bits y lo entrega en una cookie. En MariaDB
guarda su hash SHA-256, el usuario, la fecha de vencimiento y timestamps. El identificador de
sesión no se devuelve en JSON. Las contraseñas se almacenan con Argon2id (19 MiB, dos iteraciones,
paralelismo 1), no en texto plano.

Cada petición protegida comprueba la sesión, su vencimiento y que el usuario siga existiendo
y activo. Las sesiones de usuarios eliminados o inactivos se rechazan. La autorización verifica
la expiración directamente; `sessions:clean --apply` permite limpiar las filas vencidas en MariaDB.

Un login crea una sesión nueva y revoca la sesión anterior que presentó ese cliente. No cierra
todas las sesiones de otros dispositivos. Logout revoca la sesión actual en MariaDB.
Las rutas `/admin/users` exigen rol administrador; las operaciones de catálogo permiten al personal autenticado según sus guardas.

| Propiedad de cookie | Desarrollo | Producción |
| --- | --- | --- |
| Nombre | `ritual_session` | `__Host-ritual_session` |
| HttpOnly | Sí | Sí |
| Secure | No | Sí |
| SameSite | Lax | Lax |
| Path | `/` | `/` |
| Domain | No se establece; host-only | No se establece; host-only |
| Duración | 8 horas por defecto | Configurable con el mismo límite |

La duración es absoluta: la actividad no la renueva silenciosamente. Las respuestas de sesión
y de las operaciones protegidas por estos guards incluyen `Cache-Control: no-store`.

### 3.2 Origen y CSRF

Para todas las escrituras del catálogo y logout se requieren conjuntamente:

1. Cookie de sesión válida: identifica al usuario.
2. `Origin` exacto dentro de los permitidos: verifica el origen declarado de la petición.
3. `X-CSRF-Token`: token completo correspondiente a esa misma sesión.

El CSRF se obtiene en login o `/auth/me`, se deriva del identificador de sesión con HMAC-SHA256
y se compara en tiempo constante. No sustituye la cookie ni es una contraseña. Al cambiar la
sesión cambia el CSRF; no mezcles un token anterior con una cookie nueva.

Los guards se ejecutan en orden: origen, sesión y CSRF. Por eso una petición sin origen puede
responder 403 antes de comprobar si falta la sesión. Login exige origen permitido, pero no un
CSRF previo. `/auth/me` requiere sesión, sin exigir `Origin` ni CSRF como guards.

Para Apidog, en las escrituras:

```http
Origin: http://localhost:5173
Content-Type: application/json
X-CSRF-Token: <csrfToken-completo>
```

Apidog debe enviar también la cookie del login. Marca los headers como activos. No pongas
comillas, espacios adicionales ni `/` final en Origin. Si envías Content-Type a una ruta con
el guard de origen, debe ser `application/json`; admite parámetros como `charset=utf-8`.
En PATCH/DELETE con JSON usa `{}` cuando se indique, en vez de un cuerpo vacío con Content-Type JSON.

### 3.3 Variables de entorno y CORS

Estas son reglas de configuración, no los valores secretos del entorno del proyecto:

| Variable | Regla |
| --- | --- |
| `NODE_ENV` | `production` activa los requisitos de producción |
| `AUTH_ALLOWED_ORIGINS` | Lista de orígenes exactos separados por comas; sin comodines, rutas ni barra final |
| `AUTH_SESSION_TTL_SECONDS` | Predeterminado 28800; entero entre 60 y 86400 |
| `PORT` | Predeterminado 3000 |
| `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_DATABASE` | Conexión del backend a MariaDB; no se envían al cliente |

Orígenes predeterminados de desarrollo:

```text
http://localhost:5173
http://127.0.0.1:5173
http://localhost:3000
http://127.0.0.1:3000
```

En producción `AUTH_ALLOWED_ORIGINS` es obligatorio y sus orígenes deben usar HTTPS.
CORS permite credenciales para los orígenes configurados y los headers `Content-Type` y
`X-CSRF-Token`. CORS regula el acceso desde navegadores: no reemplaza la autenticación ni
impide a un cliente HTTP externo declarar un Origin. La protección privada requiere la sesión y CSRF.

Las rutas públicas no exigen sesión; una web de otro origen necesita además que CORS permita
leer las respuestas. No mezcles frontend en `localhost` con API en `127.0.0.1`: son hosts
distintos para cookies y SameSite. En producción se prevé frontend y API bajo el mismo sitio
con HTTPS. El arranque actual en loopback y Docker Compose para MariaDB son de desarrollo;
no constituyen por sí mismos un despliegue de internet. En un contenedor habrá que revisar la
interfaz de escucha y, detrás de un proxy, configurar únicamente proxies de confianza.

### 3.4 Límites de login

Se permiten 10 verificaciones por IP en 60 segundos y 20 por username en 15 minutos,
contando verificaciones correctas e incorrectas. El exceso devuelve 429. El limitador vive
en memoria por proceso y se reinicia con él; varias réplicas necesitarían un mecanismo compartido.

## 4. Autenticación

### POST /auth/login

Body JSON obligatorio y Origin permitido:

```json
{
  "username": "usuario-de-prueba",
  "password": "<contraseña-del-usuario>"
}
```

Username: 3–30 caracteres, primer carácter letra ASCII o número; después admite letras,
números, punto, guion y guion bajo. Se recorta y convierte a minúsculas. La contraseña no se
recorta ni normaliza; login acepta 1–128 caracteres, mientras el alta local exige 12–128.
No admite campos adicionales ni parámetros de consulta.

Respuesta 200, además de Set-Cookie:

```json
{
  "data": {
    "id": "507f1f77bcf86cd799439010",
    "name": "Personal de prueba",
    "username": "usuario-de-prueba",
    "role": "barista"
  },
  "csrfToken": "<token-csrf-de-la-sesion>"
}
```

Usuario inexistente, contraseña incorrecta y cuenta inactiva producen el mismo 401,
`Credenciales inválidas`. No se devuelve email, contraseña ni hash del usuario.

### GET /auth/me

Sin Body, con cookie de sesión. Devuelve 200 con el mismo contrato de usuario y CSRF del
login; no crea ni renueva una sesión. Sin sesión válida responde 401. Sirve para recuperar
el estado de sesión y CSRF al recargar el frontend. No acepta parámetros de consulta.

### POST /auth/logout

Sesión + Origin + CSRF. Puede ir sin Body y sin Content-Type o con Body JSON `{}`.
No acepta campos ni parámetros de consulta adicionales. Revoca la sesión y borra la cookie.
Devuelve **204 sin cuerpo**: no intentes interpretarlo como JSON. Una nueva petición privada
con la cookie revocada devuelve 401 si el origen de la petición es correcto.

## 5. Categorías

### GET /menu/categories

Público, sin Body ni parámetros. Devuelve todas las categorías activas, incluso sin productos,
ordenadas por `sortOrder` e id. Ejemplo 200:

```json
{
  "data": [{
    "id": "507f1f77bcf86cd799439011",
    "name": "Cafés calientes",
    "slug": "cafes-calientes",
    "description": "Nuestra selección",
    "imageUrl": null
  }]
}
```

Sin categorías activas responde 200 con `data: []`. No permite consultar inactivas.

### POST /barista/categories

Privado. Body mínimo:

```json
{
  "name": "Cafés calientes",
  "slug": "cafes-calientes"
}
```

| Campo | Obligatorio | Validación / valor predeterminado |
| --- | --- | --- |
| `name` | Sí | Texto recortado de 2–80 caracteres |
| `slug` | Sí | Único, recortado y convertido a minúsculas; segmentos ASCII alfanuméricos separados por guiones |
| `description` | No | Texto, máximo 500; predeterminado `""`; no null |
| `imageUrl` | No | Texto/ruta o null; predeterminado null |
| `sortOrder` | No | Entero seguro no negativo; predeterminado 0; no null |
| `isActive` | No | Boolean real; predeterminado true; no null |

No acepta campos ni query adicionales. Responde 201 con `data` igual al contrato público
de categoría, más `sortOrder` e `isActive`. Crear con `isActive: false` también responde 201,
pero no aparece en el GET público. Slug repetido normalizado: 409, incluso bajo concurrencia.
Los timestamps se guardan y no se exponen.

### GET /barista/categories

Requiere cookie de sesión activa. Devuelve todas las categorías, activas e inactivas, ordenadas
por `sortOrder` e id. La respuesta es `{ "data": [...] }` e incluye `sortOrder` e `isActive`.

### PUT /barista/categories/:id

Requiere sesión, origen permitido y CSRF. Acepta cualquier subconjunto de `name`, `slug`,
`description`, `imageUrl`, `sortOrder` e `isActive`; los campos omitidos se conservan. El parámetro
acepta el id o slug. Devuelve 200 con la categoría actualizada; slug duplicado: 409; inexistente: 404.

### PATCH /barista/categories/:id/toggle-active

Requiere sesión, origen permitido y CSRF. Body `{}`. Invierte `isActive`, devuelve 200 y la categoría
actualizada. Desactivar una categoría la oculta del menú público, pero no borra sus productos.

### DELETE /barista/categories/:id

Requiere sesión, origen permitido y CSRF. Elimina solo categorías sin productos asociados; devuelve
200 `{ "success": true }`. Si aún tiene productos asignados devuelve 409: primero reasigna esos
productos o desactiva la categoría.

## 5.1 Grupos del menú

Los grupos principales son fijos (`brewing`, `hot`, `cold`, `cocktails`, `food`): no se crean ni se
eliminan; solo se editan su nombre visible, su descripción y su posición. Cada producto indica su grupo
en `menuGroup` y ese valor es el `id` del grupo, por lo que renombrar un grupo no cambia sus productos.

### GET /menu/groups

Público, sin Body ni parámetros. Devuelve los cinco grupos ordenados por `sortOrder` e id. Ejemplo 200:

```json
{
  "data": [{
    "id": "brewing",
    "name": "Brewings y filtrados",
    "description": "Métodos de filtrado preparados al momento",
    "sortOrder": 10
  }]
}
```

### GET /barista/menu-groups

Privado. Igual que la lista pública, con `productCount`: número de productos no archivados de cada grupo.

### PUT /barista/menu-groups/:id

Privado. Requiere los tres campos:

```json
{ "name": "Bebidas Calientes", "description": "", "sortOrder": 20 }
```

`name`: 2 a 80 caracteres. `description`: hasta 500 caracteres (puede ser `""`). `sortOrder`: entero de
0 a 100000; un valor menor aparece antes en el menú. Responde 200 con el grupo actualizado, 400 si el
Body no es válido y 404 si el `id` no es uno de los cinco grupos.

## 6. Productos: lectura pública

### Reglas de publicación

Un producto aparece en listado y detalle únicamente si:

- Tiene `isVisible: true`, `isArchived: false` e `isAvailable: true`.
- Su categoría existe y tiene `isActive: true`.
- Si usa precio por variantes, tiene al menos una variante disponible.

Variantes y extras no disponibles se omiten. Las variantes se ordenan por `sortOrder` y código;
los extras conservan el orden de su array. La disponibilidad es manual: no hay conteo ni
descuento automático de stock. Un producto oculto o no disponible no es públicamente distinguible
de uno inexistente mediante el detalle: devuelve 404.

### GET /menu/products

Público. Admite exclusivamente estos query:

| Parámetro | Predeterminado | Regla |
| --- | --- | --- |
| `category` | Sin filtro | Slug de categoría, en minúsculas, sin espacios ni tildes |
| `page` | 1 | Entero positivo seguro; el desplazamiento calculado también debe ser seguro |
| `limit` | 20 | Entero entre 1 y 50 |

```http
GET http://localhost:3000/api/v1/menu/products?category=cafes-calientes&page=1&limit=20
```

No admite fracciones, notación científica, arrays/objetos ni query adicionales. Una categoría
inexistente o inactiva produce una lista vacía. Se ordena por `sortOrder` e id. Respuesta 200:

```json
{
  "data": [{
    "id": "507f1f77bcf86cd799439012",
    "name": "Americano",
    "slug": "americano",
    "description": "Café de prueba",
    "category": {
      "id": "507f1f77bcf86cd799439011",
      "name": "Cafés calientes",
      "slug": "cafes-calientes"
    },
    "categories": [{
      "id": "507f1f77bcf86cd799439011",
      "name": "Cafés calientes",
      "slug": "cafes-calientes"
    }],
    "pricingType": "fixed",
    "price": "3.50",
    "currency": "USD",
    "imageUrl": null,
    "isAvailable": true,
    "origin": null,
    "roastLevel": null,
    "tastingNotes": [],
    "extractionMethod": null,
    "temperature": null,
    "allergens": [],
    "isSpecialty": false,
    "variants": [],
    "extras": []
  }],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Sin resultados: `data: []`, total 0 y totalPages 0. Una página posterior a la última conserva
el total real, aunque su data esté vacía. La paginación por desplazamiento no es una instantánea
frente a cambios concurrentes.

### GET /menu/products/:slug

Público, sin query ni Body. Recibe un slug válido, no el id de MariaDB. Responde 200 con un
producto bajo `data`, usando el contrato anterior sin `meta`. Slug inválido: 400; válido pero
inexistente o no público: 404.

Los precios de salida son cadenas decimales de dos posiciones, en USD. Para precio por variantes,
`price` es null y cada variante contiene `code`, `name`, `price` e `isAvailable`. Los extras incluyen
además `maxQuantity`. No se exponen `_id`, `categoryId`, `isVisible`, `isArchived` ni timestamps.

## 7. Productos: administración privada

Los cuatro métodos requieren sesión + origen + CSRF. Usa el id recibido al crear; el servicio
actual también busca por slug si el parámetro no tiene formato de ObjectId.

### POST /barista/products

Body mínimo:

```json
{
  "name": "Americano",
  "category": "cafes-calientes",
  "categoryIds": ["507f1f77bcf86cd799439011"],
  "price": 3.5
}
```

| Campo | Obligatorio en POST | Comportamiento |
| --- | --- | --- |
| `name` | Sí | Texto, mínimo 2 en DTO; se recorta al guardar; esquema limita a 120 |
| `category` | No si se envía `categoryIds` | Texto: id o slug; se conserva para clientes anteriores |
| `categoryIds` | No si se envía `category` | Array de 1–20 ids o slugs de categorías existentes, sin duplicados |
| `price` | Sí | Número finito no negativo; se guarda redondeado con dos decimales |
| `description` | No | Texto, vacío por defecto; esquema limita a 1000 |
| `imageUrl` | No | Texto/ruta; null por defecto |
| `origin`, `roastLevel`, `extractionMethod`, `temperature` | No | Textos, null por defecto |
| `tastingNotes`, `allergens` | No | Arrays de textos, vacíos por defecto |
| `isAvailable` | No | Boolean, true por defecto |
| `isSpecialty` | No | Boolean, false por defecto |

`price` debe ir sin comillas: `3.5`, no `"3.50"`. Actualmente un número con más de dos decimales
se redondea, no se rechaza. La entrada y salida monetaria tienen contratos distintos.

El servidor genera el slug a partir del nombre, añadiendo sufijos si ya existe; asigna orden,
precio fijo, variantes/extras vacíos, visibilidad true y archivado false. El cliente no puede
enviar `slug`, `pricingType`, `variants`, `extras`, `sortOrder`, `isVisible` o `isArchived`.
Crear variantes/extras mediante estos endpoints no está implementado.

Respuesta 201 con `data` y el contrato de producto mostrado antes. Una categoría inexistente
responde 400 con `Categoría no válida: ...`. Una categoría existente pero inactiva se puede
asociar administrativamente, aunque el producto quede fuera del menú público. `categoryIds`
establece todas las categorías del producto. La primera queda como categoría principal en
`category` para mantener compatibilidad; el GET devuelve además la lista completa en `categories`.

### PUT /barista/products/:id

Permite enviar solo los campos que cambian, con las mismas propiedades del POST, todas
opcionales. Los omitidos se conservan. Enviar `categoryIds` reemplaza el conjunto completo de
categorías asignadas; si no se envía, las asignaciones no cambian. Ejemplo:

```json
{
  "name": "Americano actualizado",
  "description": "Descripción actualizada",
  "price": 4.5
}
```

Responde 200 con `data`. Cambiar el nombre no regenera el slug. Un producto inexistente devuelve 404.
Limitación actual: si se envía una categoría inexistente en PUT, se conserva la categoría anterior
sin rechazar el cambio; no debe interpretarse el 200 como confirmación de esa reasignación.

Los DTO opcionales de productos no rechazan null de forma uniforme; algunos campos pueden fallar
después en el servicio o esquema. Envía tipos válidos y omite lo que no quieras cambiar. Esta
limitación sigue pendiente de homogeneizar; no se documenta null como entrada general admitida.

### PATCH /barista/products/:id/toggle-availability

Body JSON `{}`. Invierte el estado actual: true pasa a false y false a true. Responde 200
con el producto y el nuevo `data.isAvailable`. **No recibe un estado explícito.** Repetirlo
vuelve a invertirlo; no lo reintentes automáticamente como si fuera idempotente.

La desactivación guarda false y lo retira del menú público. La reactivación guarda true,
pero la publicación depende también de visibilidad, archivado, categoría y variantes.
POST, PUT y PATCH construyen su respuesta administrativa sin aplicar los filtros públicos:
crear/editar/desactivar un producto no disponible ya no provoca el falso 404 anterior.

### DELETE /barista/products/:id

Body JSON `{}`. Eliminación física y definitiva. Respuesta 200:

```json
{ "success": true }
```

Repetir la eliminación devuelve 404. No hay papelera ni restauración.

Las validaciones de query/Body no son idénticas en todo el backend: a diferencia de categorías,
auth y Coffee Types, el controlador privado de productos no tiene un DTO de query; PATCH y
DELETE tampoco validan su Body con un DTO. No envíes parámetros ni campos extra a esas operaciones
y no asumas que siempre se rechazarán con 400. Los campos desconocidos de POST/PUT sí se rechazan.

## 8. Coffee Types

Son especies y variedades botánicas, no bebidas. La colección no tiene referencias a productos
ni categorías. Publicar un Coffee Type no crea un producto ni cambia su disponibilidad.

### GET /coffee-types

Público, sin Body ni query. Lista todos los registros con `isPublished: true`, sin paginación,
ordenados por `sortOrder` e id. Sin publicados devuelve 200 con `data: []`. Intentar
`?isPublished=false` se rechaza con 400; no permite leer borradores.

Ejemplo de registro de respuesta:

```json
{
  "id": "507f1f77bcf86cd799439013",
  "name": "Café de prueba",
  "slug": "cafe-de-prueba",
  "classification": "variety",
  "scientificName": null,
  "description": "Descripción del registro",
  "origin": null,
  "flavorNotes": [],
  "imageUrl": null,
  "isPublished": true,
  "sortOrder": 0
}
```

GET lo devuelve en `data: [...]`; las escrituras devuelven un registro en `data: {...}`.

### POST /barista/coffee-types

Privado. Body mínimo:

```json
{
  "name": "Café de prueba",
  "slug": "cafe-de-prueba",
  "classification": "variety",
  "description": "Descripción del registro"
}
```

| Campo | Obligatorio al crear | Validación / predeterminado |
| --- | --- | --- |
| `name` | Sí | Texto no vacío tras recortar |
| `slug` | Sí | Único; recortado, minúsculas, segmentos ASCII alfanuméricos separados por guiones |
| `classification` | Sí | Exactamente `species` (especie) o `variety` (variedad) |
| `description` | Sí | Texto no vacío tras recortar |
| `scientificName`, `origin`, `imageUrl` | No | Texto recortado o null; predeterminado null |
| `flavorNotes` | No | Array de textos no vacíos y recortados; predeterminado `[]`; no null |
| `isPublished` | No | Boolean real; predeterminado false; no null |
| `sortOrder` | No | Entero seguro no negativo; predeterminado 0; no null |

Responde 201. Por defecto crea un borrador que no aparece en el GET público. Se permite crear
publicado mediante `isPublished: true`. El slug duplicado normalizado responde 409, incluso con
creaciones simultáneas. Guarda timestamps sin exponerlos.

### PUT /barista/coffee-types/:id

Privado. Modifica uno o varios campos de la tabla anterior; conserva los omitidos. Un Body
vacío se rechaza con 400. Ejemplo:

```json
{
  "description": "Descripción actualizada",
  "flavorNotes": ["Floral", "Cacao"],
  "sortOrder": 1
}
```

Permite actualizar `isPublished` o el slug. Usa null para limpiar scientificName, origin o
imageUrl, y `[]` para vaciar flavorNotes. Devuelve 200 incluso si sigue siendo borrador.
Un slug duplicado devuelve 409 sin guardar la modificación.

### PATCH /barista/coffee-types/:id/publication

Privado. Requiere exclusivamente:

```json
{ "isPublished": true }
```

Usa false para inactivar. Responde 200 con el estado solicitado, incluso si ya tenía ese
valor. Es idempotente respecto al estado de publicación: repetir true no lo cambia a false.
No admite `"true"`, `"false"`, números, null ni campos adicionales. Despublicar no genera un
falso 404: devuelve el registro privado y lo retira del listado público.

### DELETE /barista/coffee-types/:id

Privado, Body JSON `{}`. Eliminación definitiva; responde 200 con `{"success": true}`.

PUT, PATCH y DELETE de Coffee Types aceptan exclusivamente un id MariaDB de 24 caracteres
hexadecimales: formato incorrecto produce 400; formato correcto pero inexistente, 404.
Los seis endpoints rechazan query desconocidos. No hay detalle público por slug/id.

### GET /barista/coffee-types

Exige sesión activa de administrador o barista, sin requerir CSRF ni Origin como guards de
lectura. Devuelve 200 con `data: [...]`, incluyendo publicados y borradores, ordenados por
sortOrder e id. Usa el mismo contrato de campos del GET público y `Cache-Control: no-store`.
Sin sesión, con sesión revocada/vencida o usuario inactivo responde 401.

La pantalla `/barista/coffee-types`, accesible en la navegación del personal, usa este
listado para crear, editar, publicar/inactivar y eliminar mediante los endpoints privados.
Solo confirma cambios locales tras éxito del servidor. Eliminar requiere confirmación
en la interfaz y es definitivo. La página pública sigue mostrando solo publicados.

## 9. Ruta de plantilla

`GET /api/v1` devuelve 200 con el texto `Hello World!`. No es JSON y no constituye una
comprobación completa de salud de MariaDB o del sistema.

## 10. Errores y diagnóstico en Apidog

Formato habitual de las excepciones de NestJS:

```json
{
  "message": "Token CSRF no válido",
  "error": "Forbidden",
  "statusCode": 403
}
```

`message` puede ser un array en errores de validación. No todas las rutas admiten todos los
códigos: consulta su contrato concreto y el mensaje de respuesta.

| Código | Significado y comprobación |
| --- | --- |
| 400 | JSON/datos/query inválidos; verifica nombres, tipos, id y reglas de cada endpoint |
| 401 | Credenciales inválidas o sesión ausente/inválida/revocada/vencida; inicia sesión y revisa la cookie |
| 403, Origen no permitido | Falta Origin o no coincide exactamente con la configuración |
| 403, Token CSRF no válido | Falta el token completo o no pertenece a la cookie enviada |
| 404 | Recurso inexistente o, en el detalle público de productos, excluido por publicación |
| 409 | Slug duplicado de categorías o Coffee Types; productos no tienen el mismo contrato de conflicto |
| 415 | Content-Type no admitido por las rutas con guard de origen |
| 429 | Exceso de verificaciones de login; espera a que venza la ventana |
| 500 | Fallo interno; no es una respuesta válida de negocio y debe investigarse |

`ECONNREFUSED 127.0.0.1:3000` no es un código HTTP: Apidog no logró conectar. Confirma que el
backend sigue ejecutándose y que coinciden host/puerto. El comando de crear administrador
termina al crear la cuenta y no deja la API ejecutándose.

Si Apidog espera 200 y recibes 201 al crear, cambia su respuesta esperada a 201: la creación
fue correcta. En logout espera 204. Si un visor parece vacío, revisa el texto/tema y el cuerpo
real antes de atribuirlo al servidor.

## 11. Secuencia de prueba completa

1. Inicia MariaDB y el backend. Comprueba `GET /api/v1`.
2. Haz login con un usuario real de pruebas, guarda la cookie y copia el CSRF completo.
3. Consulta `/auth/me`: debe devolver identidad y CSRF con 200.
4. Crea una categoría con un slug único y espera 201. Confirma su aparición pública si está activa.
5. Crea un producto con esa categoría. Guarda su id y slug. Debe responder 201.
6. Consulta listado y detalle del producto sin autenticación.
7. Actualízalo con PUT. Envía PATCH con `{}` para desactivarlo; espera 200 y comprueba que no
   aparece públicamente. Otro PATCH lo reactiva.
8. Crea un Coffee Type sin isPublished. Guarda su id; no debe aparecer en el GET público.
9. Actualízalo con PUT. Publica con PATCH `{"isPublished": true}` y consulta el listado público.
   Repite el mismo PATCH: debe seguir publicado. Despublica con false y comprueba que desaparece.
10. Elimina los productos y Coffee Types temporales con DELETE. La categoría no tiene DELETE disponible.
11. Haz logout con la cookie y CSRF correctos: 204. `/auth/me` después debe devolver 401.

Para comprobar la protección, prueba una operación privada con Origin válido pero sin cookie
(401), y con cookie válida pero CSRF ausente/incorrecto (403). Verifica que no haya cambios
en los documentos. Una cookie de sesión cerrada, vencida o de usuario inactivo tampoco autoriza.

## 12. Integración futura del frontend

El navegador gestiona Cookie y Origin: no intentes establecerlos manualmente desde JavaScript.
Con frontend y API en orígenes distintos, usa `credentials: 'include'`. Conserva el CSRF en
memoria; al recargar, recupéralo mediante `/auth/me`. HttpOnly impide leer la cookie de sesión
con `document.cookie`; no copies el identificador a localStorage ni a la URL.

Ejemplo documental para una escritura después de iniciar sesión:

```typescript
const response = await fetch('http://localhost:3000/api/v1/barista/coffee-types', {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
  },
  body: JSON.stringify({
    name: 'Café de prueba', slug: 'cafe-de-prueba',
    classification: 'variety', description: 'Registro de prueba',
  }),
});
const result = await response.json();
if (!response.ok) throw new Error(JSON.stringify(result.message));
```

No llames a response.json() en el 204 de logout. Ocultar botones o rutas en React no sustituye
la protección del backend. Esta documentación no implementa cambios en el frontend.

## 13. Alcance pendiente y límites actuales

- Categorías: editar, activar/inactivar, eliminar y listar inactivas desde una ruta privada.
- Usuarios: registro/administración por API, cambio/recuperación de contraseña y revocación global de sesiones.
- Productos: GET privado de todo el catálogo; CRUD de variantes/extras; visibilidad/archivado;
  validaciones uniformes de null, query, Body e id; rechazo de categoría inválida en PUT;
  política uniforme de precisión de entrada y conflictos concurrentes de slug.
- Stock cuantitativo, pedidos, facturas y auditorías por HTTP. Existen modelos, no endpoints de negocio.
- Asociación de Coffee Types con productos: no está implementada.
- Despliegue de producción, proxy y conexión de autenticación del frontend.

Los PUT actuales se comportan como actualizaciones parciales, aunque usen PUT. Las eliminaciones
de productos y Coffee Types son físicas. No se implementa transacción general ni restauración.
Los DTO, servicios y esquemas no tienen todavía un tratamiento uniforme de todos los errores:
un fallo tardío de esquema puede terminar en 500 en algunas operaciones de productos.

## 14. Pruebas y documentación relacionada

Última verificación de la implementación previa a esta guía: 295 pruebas unitarias y 212 de
integración aprobadas; compilación, tipos y lint correctos. Esta cifra describe esa ejecución,
no una garantía sobre cambios posteriores.

```powershell
pnpm.cmd build:api
pnpm.cmd --dir apps/api test
pnpm.cmd --dir apps/api test:e2e
pnpm.cmd --dir apps/api lint
pnpm.cmd --dir apps/api exec tsc --noEmit --incremental false
```

Las integraciones usan MariaDB local y `ritual_coffee_test`, con datos temporales y limpieza
limitada a su ejecución. No vacían bases/colecciones ni insertan datos reales en `ritual_coffee`.
`pnpm.cmd run rebuild` limpia y compila el proyecto completo, incluido el frontend; para
compilar solamente el backend usa `pnpm.cmd build:api`.

Referencias del repositorio:

- [Autenticación y detalles de integración](autenticacion.md).
- [Menú público](endpoints-publicos.md).
- [Coffee Types y ejemplos de Apidog](coffee-types.md).
- [Modelo de datos y transferencia MariaDB](migracion-mariadb.md).

Fuentes de implementación revisadas: controladores de app, auth, categorías, productos y
Coffee Types; DTO; servicios; guards de sesión/origen/CSRF; configuración HTTP y de autenticación.
Esta guía es el inventario consolidado; algunas guías específicas conservan contexto histórico
de las fases en que se incorporó cada módulo.
