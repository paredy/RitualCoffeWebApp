# Importar el menú PDF en MariaDB

Los datos revisados del documento **Menú – RITUAL Coffee Lab.pdf** permanecen en `apps/api/src/database/menu-ritual-pdf.data.ts`. La API y su importador ahora utilizan MariaDB; el código anterior de MongoDB se conserva únicamente como referencia de la migración.

| Categoría | Slug | Productos |
| --- | --- | ---: |
| Espresso y calientes | espresso | 14 |
| Brewing y filtrados | filtrados | 9 |
| Bebidas frías y otras bebidas | frias | 7 |
| Cócteles con café | cocteles | 11 |
| Total | | 41 |

Cada presentación sigue siendo un producto independiente de precio fijo; filtrados de 250 ml y 500 ml mantienen registros separados. Los 17 jarabes Monin de 0.75 se conservan como datos pendientes sin asignarlos a bebidas; no se insertan productos extra. No se inventan imágenes, alérgenos ni información ausente.

## Comandos desde la raíz

```powershell
# Verificar los datos sin conexión
pnpm.cmd --dir apps/api menu:import --validate

# Preparar las tablas una sola vez en una base NUEVA y exclusiva
pnpm.cmd --dir apps/api db:prepare --apply

# Simular: solo lectura
pnpm.cmd --dir apps/api menu:import

# Aplicar: insertar únicamente los faltantes
pnpm.cmd --dir apps/api menu:import --apply
```

Usa las variables privadas `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USER` y `DB_PASSWORD`. El backend no necesita estar encendido, pero MariaDB sí. Los comandos compilan el backend antes de ejecutarse.

El plan marca `insertar` o `conservar`. Busca por slug, nombre normalizado y alias del seed anterior. Si hay varias coincidencias o un registro corresponde a dos entradas, aborta. No actualiza precios, imágenes, estados, descripciones ni fechas existentes. Una categoría inactiva permanece inactiva y sus productos no aparecen en el menú público.

La aplicación se ejecuta en una transacción: si alguna inserción falla, revierte toda esa carga. Las ejecuciones del importador se serializan y los slugs tienen índices únicos. Repetir el comando no duplica registros ya reconocidos.

Si se transferirán los datos actuales de MongoDB, **hacer primero esa transferencia sobre el destino vacío** y después ejecutar este importador para completar faltantes. Consultar [migración a MariaDB](migracion-mariadb.md).

Verificar con `GET /api/v1/menu/categories` y `GET /api/v1/menu/products?limit=50` localmente, o con el prefijo `/app/api/v1` en cPanel. También puedes consultar las tablas en phpMyAdmin. Se conservan las grafías del PDF, incluyendo Machiatto, Siphone y Gin Tónic Coffe.
