# Coffee Types: endpoints y pruebas en Apidog

Esta colección contiene información de especies y variedades de café. No son bebidas del
menú y actualmente no tiene referencias a productos ni categorías. La API no crea registros
automáticamente en la base de desarrollo.

## Consulta desde Nuestro Café

La página pública `/nuestro-cafe` consulta `GET /api/v1/coffee-types` al abrirse, sin cookie,
login ni token CSRF. Usa el proxy `/api` de Vite en desarrollo; el despliegue debe dirigir
esa misma ruta al backend. Se conserva el orden que devuelve el servidor.

Las tarjetas muestran nombre, especie/variedad, descripción y, cuando existen, nombre
científico, origen, notas de sabor e imagen. No se muestran valores estáticos de altura,
proceso, método recomendado ni cosecha, porque no son campos del contrato actual.
Si falta la imagen o falla su carga, aparece una alternativa visual. El enlace al menú
es una navegación general; no representa una relación de Coffee Types con productos.

Mientras carga se informa al visitante. Una respuesta `data: []` muestra un mensaje de
lista vacía; no activa datos de ejemplo. Los errores de red, HTTP o formato muestran un
mensaje con botón Reintentar. Al salir de la página se cancela la solicitud pendiente.

Para comprobarlo, crea un registro por POST y publícalo con PATCH, abre `/nuestro-cafe`,
y confirma que aparece. Despublícalo y recarga: debe desaparecer. Si no hay publicados,
debe aparecer el mensaje de lista vacía.

## Gestión desde el panel

La sección **Tipos de café**, en `/barista/coffee-types`, está disponible para baristas y
administradores con sesión activa, tanto en la navegación móvil como en escritorio.
Consulta el GET privado para incluir registros publicados, inactivos y borradores.

Permite buscar por nombre, slug, nombre científico u origen, filtrar por publicación,
crear y editar todos los campos, publicar/inactivar y eliminar con confirmación explícita.
El formulario permite generar el slug desde el nombre y escribir una nota de sabor por línea.
La imagen es una URL/ruta de texto; no hay subida de archivos. Los registros nuevos se
preparan como borradores salvo que se marque la casilla de publicación.

Las operaciones usan la cookie y CSRF existentes. No se actualiza el listado local hasta
que el servidor confirme la operación. Durante un guardado se bloquean las acciones para
evitar duplicarlas. Si hay errores, se informa al usuario sin simular éxito ni perder el
formulario. El botón **Actualizar** vuelve a consultar el catálogo. Despublicar mantiene
el registro en administración y lo retira del GET público; recarga Nuestro Café para verlo.

No requiere cambios en el esquema, ejecutar el seed ni crear cuentas automáticamente.

## Endpoints

Prefijo local: `http://localhost:3000/api/v1`.

| Acceso | Método | Ruta | Resultado correcto |
| --- | --- | --- | --- |
| Público | GET | `/coffee-types` | `200`, `{ "data": [...] }` con todos los publicados |
| Privado | GET | `/barista/coffee-types` | `200`, `{ "data": [...] }` con publicados y borradores |
| Privado | POST | `/barista/coffee-types` | `201`, `{ "data": { ... } }` con el registro creado |
| Privado | PUT | `/barista/coffee-types/:id` | `200`, `{ "data": { ... } }` con el registro actualizado |
| Privado | PATCH | `/barista/coffee-types/:id/publication` | `200`, `{ "data": { ... } }` con el estado solicitado |
| Privado | DELETE | `/barista/coffee-types/:id` | `200`, `{ "success": true }` |

El GET público no requiere sesión ni CSRF, devuelve únicamente `isPublished: true` y ordena por
`sortOrder` ascendente, con desempate por id. Devuelve todos los publicados, sin paginación
ni filtros. Los parámetros de consulta desconocidos se rechazan; `?isPublished=false` no
permite leer borradores. El GET privado exige cookie de sesión válida, sin CSRF ni Origin
obligatorios como guards; devuelve todos con el mismo contrato y orden. Envía `Cache-Control:
no-store`. Ninguno acepta query desconocidos. No hay un GET individual por slug o id.

Las escrituras admiten administradores y baristas activos. Requieren la cookie de sesión
del login, el origen permitido y `X-CSRF-Token` de esa misma sesión. Una sesión cerrada,
vencida o de un usuario inactivo no permite modificar datos.

## Configuración en Apidog

Inicia sesión con `POST /api/v1/auth/login`. Mantén `localhost` tanto en el login como en las
peticiones siguientes para que Apidog envíe la cookie `ritual_session` correspondiente.
No uses Bearer ni Basic Auth. En las cuatro operaciones de escritura privadas envía:

```http
Origin: http://localhost:5173
Content-Type: application/json
X-CSRF-Token: <csrfToken-completo-de-login-o-me>
```

`Origin` debe coincidir exactamente con uno permitido en la configuración de autenticación.
No añadas comillas, espacios ni una barra final. Selecciona Body JSON para los ejemplos.

### Crear

```http
POST http://localhost:3000/api/v1/barista/coffee-types
```

```json
{
  "name": "Café de prueba",
  "slug": "cafe-de-prueba",
  "classification": "variety",
  "description": "Registro temporal para comprobar la API"
}
```

Respuesta `201`:

```json
{
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "name": "Café de prueba",
    "slug": "cafe-de-prueba",
    "classification": "variety",
    "scientificName": null,
    "description": "Registro temporal para comprobar la API",
    "origin": null,
    "flavorNotes": [],
    "imageUrl": null,
    "isPublished": false,
    "sortOrder": 0
  }
}
```

Guarda `data.id` para PUT, PATCH y DELETE. Por defecto se crea como borrador y todavía no
aparece en el GET público. Puedes enviar `isPublished: true` en POST para publicarlo al crear.

| Campo | Regla | Valor predeterminado al crear |
| --- | --- | --- |
| `name` | Texto obligatorio, no vacío después de quitar espacios exteriores | — |
| `slug` | Texto obligatorio y único; se recorta y convierte a minúsculas; solo segmentos de letras ASCII y números separados por guiones, sin espacios ni tildes | — |
| `classification` | Obligatorio: `species` (especie) o `variety` (variedad) | — |
| `description` | Texto obligatorio, no vacío después de quitar espacios exteriores | — |
| `scientificName` | Texto opcional o null | null |
| `origin` | Texto opcional o null | null |
| `flavorNotes` | Lista opcional de textos no vacíos; cada nota se recorta; no acepta null | `[]` |
| `imageUrl` | Texto opcional o null; admite URL o ruta, no sube archivos | null |
| `isPublished` | Boolean real, sin comillas; no acepta null | false |
| `sortOrder` | Entero seguro no negativo, sin comillas; no acepta null | 0 |

No envíes `_id`, referencias a productos/categorías ni otros campos desconocidos.
Los timestamps se guardan automáticamente y no se exponen en las respuestas.

### Actualizar

```http
PUT http://localhost:3000/api/v1/barista/coffee-types/<id>
```

```json
{
  "description": "Descripción actualizada",
  "flavorNotes": ["Floral", "Cacao"],
  "sortOrder": 1
}
```

En esta API, PUT permite enviar solo los campos que cambian. Los omitidos se conservan;
un Body vacío se rechaza. Los mismos campos de POST pueden actualizarse. Usa null para
limpiar `scientificName`, `origin` o `imageUrl`, y `[]` para vaciar las notas. Un slug nuevo
debe seguir siendo único. Devuelve `200` incluso cuando el registro es un borrador.

### Activar o inactivar la publicación

```http
PATCH http://localhost:3000/api/v1/barista/coffee-types/<id>/publication
```

```json
{
  "isPublished": true
}
```

Usa false para retirarlo del listado público. Ambas operaciones responden `200` y devuelven
`data.isPublished`. El PATCH exige exclusivamente este campo, sin campos adicionales.
Repetir true mantiene publicado; repetir false mantiene inactivo. No alterna automáticamente.

Después de cada cambio comprueba, sin autenticación:

```http
GET http://localhost:3000/api/v1/coffee-types
```

### Eliminar

```http
DELETE http://localhost:3000/api/v1/barista/coffee-types/<id>
```

Usa Body JSON `{}`. La eliminación es definitiva, responde `200` con `{"success": true}`
y el registro desaparece del listado público. Repetir la eliminación responde `404`.

## Errores y validación

| Código | Motivo |
| --- | --- |
| 400 | Campos o parámetros desconocidos, datos inválidos, PUT vacío o id con formato inválido |
| 401 | Cookie ausente, inválida, revocada o vencida; usuario inactivo |
| 403 | Origen ausente/no permitido o CSRF ausente/no correspondiente a la sesión |
| 409 | Slug duplicado después de normalizar, incluso con creaciones concurrentes |
| 404 | Id válido pero registro inexistente en PUT, PATCH o DELETE |
| 415 | Content-Type enviado distinto de application/json |

Las operaciones rechazadas por autenticación, CSRF o validación no modifican documentos.
La respuesta privada se construye desde el registro guardado, sin volver a consultarlo con
el filtro público, por lo que despublicar no genera un falso `404`.

## Pruebas automatizadas

Desde la raíz del repositorio:

```powershell
pnpm.cmd --dir apps/api test src/coffee-types
pnpm.cmd --dir apps/api test:e2e test/coffee-types.e2e-spec.ts
```

Las pruebas de integración usan exclusivamente MongoDB local y la base `ritual_coffee_test`.
Crean usuarios, sesiones y registros temporales identificados por ejecución, y eliminan solo
esos datos al finalizar. Cubren el CUD de ambos roles, los valores predeterminados, publicación
idempotente, ocultación de borradores, orden, unicidad, campos inválidos, rechazos sin escritura
y una prueba con HTTP real. No vacían bases ni colecciones completas.
