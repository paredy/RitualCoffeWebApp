# Coffee Types: endpoints y pruebas en Apidog

Esta colección contiene información de especies y variedades de café. No son bebidas del
menú y actualmente no tiene referencias a productos ni categorías. Esta entrega solo
implementa el backend; no cambia el frontend ni crea registros en la base de desarrollo.

## Endpoints

Prefijo local: `http://localhost:3000/api/v1`.

| Acceso | Método | Ruta | Resultado correcto |
| --- | --- | --- | --- |
| Público | GET | `/coffee-types` | `200`, `{ "data": [...] }` con todos los publicados |
| Privado | POST | `/barista/coffee-types` | `201`, `{ "data": { ... } }` con el registro creado |
| Privado | PUT | `/barista/coffee-types/:id` | `200`, `{ "data": { ... } }` con el registro actualizado |
| Privado | PATCH | `/barista/coffee-types/:id/publication` | `200`, `{ "data": { ... } }` con el estado solicitado |
| Privado | DELETE | `/barista/coffee-types/:id` | `200`, `{ "success": true }` |

El GET no requiere sesión ni CSRF, devuelve únicamente `isPublished: true` y ordena por
`sortOrder` ascendente, con desempate por id. Devuelve todos los publicados, sin paginación
ni filtros. Los parámetros de consulta desconocidos se rechazan; `?isPublished=false` no
permite leer borradores. No se agregan consultas privadas ni un GET por slug o id.

Las escrituras admiten administradores y baristas activos. Requieren la cookie de sesión
del login, el origen permitido y `X-CSRF-Token` de esa misma sesión. Una sesión cerrada,
vencida o de un usuario inactivo no permite modificar datos.

## Configuración en Apidog

Inicia sesión con `POST /api/v1/auth/login`. Mantén `localhost` tanto en el login como en las
peticiones siguientes para que Apidog envíe la cookie `ritual_session` correspondiente.
No uses Bearer ni Basic Auth. En las cuatro operaciones privadas envía:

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
