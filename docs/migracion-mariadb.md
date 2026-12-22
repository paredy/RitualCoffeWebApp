# Migración de MongoDB a MariaDB

La API utiliza el conector oficial `mariadb` con consultas parametrizadas y transacciones InnoDB. Mongoose permanece solo como dependencia de desarrollo para validar y leer los documentos anteriores. Los módulos activos no registran proveedores MongoDB ni abren una conexión a ese motor.

## Modelo y compatibilidad

Se conservan las URLs y las estructuras JSON del frontend. Los identificadores siguen siendo cadenas hexadecimales de 24 caracteres: los registros transferidos conservan su ID y los nuevos usan 12 bytes aleatorios. Los precios se guardan en `DECIMAL(34,2)` y se devuelven como cadenas, manteniendo los dos decimales. La conexión, las tablas y las columnas textuales usan `utf8mb4`.

| Tabla | Relación |
| --- | --- |
| users | Usuarios y hashes Argon2 existentes |
| sessions | userId → users; token SHA-256 único y expiresAt |
| categories | Categorías públicas/activas |
| products | categoryId → categories |
| product_variants / product_extras | productId → products |
| coffee_types | Tipos de café y publicación |
| orders | createdBy/cancelledBy → users |
| order_items | orderId → orders; producto opcional e instantánea histórica |
| order_item_extras | itemId → order_items |
| invoices | orderId → orders; createdBy → users |
| invoice_items | invoiceId → invoices; instantánea histórica |
| audit_logs | actorUserId → users; entidad y cambios JSON |
| schema_migrations / app_locks | Versión del esquema y exclusión para operaciones críticas |

Eliminar un producto conserva las instantáneas de pedidos/facturas y pone su referencia en NULL. Las listas de notas de cata, alérgenos y el objeto del cliente se guardan como JSON validado; las relaciones operativas sí tienen claves foráneas. Los módulos de pedidos, facturas y auditoría mantienen su estructura de persistencia: esta migración no agrega endpoints que antes no existían.

La definición única está en `apps/api/src/database/sql/schema.ts`. `db:schema` y el paquete cPanel generan su SQL a partir de ella. No se ejecuta sincronización automática al iniciar. El DDL de MariaDB hace commits implícitos: la preparación aditiva puede repetirse tras una interrupción, pero no constituye una transacción de DDL ni modifica tablas incompatibles de otra aplicación. No ejecutar contra una base compartida con otro sistema.

## Grupo principal de la carta

Cada producto pertenece a un solo grupo principal (`products.menuGroup`); las categorías siguen siendo etiquetas independientes y un producto puede conservar varias. Los grupos están en la tabla `menu_groups` y son fijos: `brewing`, `hot`, `cold`, `cocktails` y `food`. Desde **Barista → Grupos del menú** se edita su nombre visible, su descripción (se muestra debajo del título de la sección en el menú público) y su posición. No se crean ni se eliminan grupos.

`products.menuGroup` guarda el identificador del grupo, vinculado a `menu_groups(id)` por la clave foránea `fk_products_menu_group`. Cambiar el nombre visible de un grupo no altera qué productos pertenecen a él.

Historial de la migración:

- `003_main_menu_group` agregó `products.menuGroup`.
- `004_brewing_menu_group` incorporó el grupo `brewing` y movió una sola vez a ese grupo los productos asignados a la categoría principal de filtrados.
- `005_managed_menu_groups` crea `menu_groups` con los cinco grupos (orden inicial: Brewings y filtrados, Bebidas Calientes, Bebidas Frías, Cócteles y Comida), convierte `products.menuGroup` en una referencia a esa tabla y conserva el grupo de cada producto. En una base que viene de `002` o anterior, asigna el grupo según la categoría principal.

En productos nuevos, el formulario propone un grupo según la categoría seleccionada y el barista puede cambiarlo. Si el menú público no puede leer `/menu/groups`, se muestra igualmente con los nombres y el orden por defecto.

En una base ya creada, aplicar `pnpm.cmd --dir apps/api db:prepare --apply` antes de iniciar el backend actualizado. La migración es aditiva, puede repetirse y no elimina productos ni categorías.

## Desarrollo local sin tocar MongoDB

1. Copiar `infrastructure/mariadb.env.example` como `infrastructure/mariadb.env` y definir contraseñas locales distintas para root y la aplicación. No versionar el archivo privado.
2. Iniciar solo MariaDB:

```powershell
docker compose --env-file infrastructure/mariadb.env -f infrastructure/compose.mariadb.yaml up -d
```

3. El backend y sus comandos cargan las variables de `apps/api/.env` y, únicamente fuera de producción, usan `infrastructure/mariadb.env` como alternativa local. Las variables del proceso y del `.env` de la API tienen prioridad. El ejemplo del archivo de infraestructura ya incluye:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3308
DB_DATABASE=ritual_coffee
DB_USER=ritual_app
DB_PASSWORD=TU_CLAVE_LOCAL
```

Puedes definir estos valores directamente en `apps/api/.env` si usas otra conexión; conserva las MONGO existentes si harás la transferencia. El puerto 3308 corresponde a la base local de desarrollo; cPanel normalmente usa 3306. Las pruebas utilizan otra instancia en 3307 y la base exclusiva `ritual_coffee_test`. No usar esa base de pruebas para la aplicación.

4. Preparar el esquema:

```powershell
pnpm.cmd --dir apps/api db:prepare --apply
```

## Transferir los datos actuales

Realizar un respaldo de MongoDB antes del corte. Detener las escrituras de la aplicación en ambos motores mientras se lee la fuente y hasta completar la verificación: la lectura secuencial de colecciones no es una instantánea transaccional global.

Desde el repositorio con dependencias de desarrollo instaladas, configurar DB_* hacia un destino nuevo ya preparado y conservar MONGO_* o MONGO_URI para leer la fuente. El proceso no imprime las conexiones. La transferencia se ejecuta fuera del modo NODE_ENV=production, desde un entorno controlado con acceso a ambos motores.

```powershell
# Simular: validar documentos, referencias y que el destino esté vacío
pnpm.cmd --dir apps/api db:transfer-mongo

# Aplicar: transacción única en MariaDB; MongoDB se consulta en lectura
pnpm.cmd --dir apps/api db:transfer-mongo --apply
```

Se transfieren usuarios, categorías, productos, variantes, extras, tipos de café, pedidos, ítems, facturas y auditoría. Se conservan IDs, hashes de contraseñas, estados y fechas presentes. Las sesiones no se transfieren: cada usuario debe iniciar sesión nuevamente. La colección de pruebas `databasetests` no forma parte del dominio y no se transfiere.

La simulación no escribe y no garantiza todas las restricciones SQL hasta aplicar. La aplicación verifica las restricciones SQL en una transacción: una colisión de índices, referencia o importe fuera de precisión revierte toda la transferencia. No redondea cantidades de factura que exceden los 12 decimales admitidos; detenerse y revisar en ese caso. También rechaza campos superiores desconocidos para evitar descartarlos silenciosamente. Los documentos originales no se borran ni actualizan.

El destino debe estar vacío en todas las tablas de negocio, incluidas sessions. Una transferencia aplicada no se puede repetir sobre el mismo destino: falla de forma conservadora en lugar de sobrescribir. Si hay que repetirla tras un corte fallido ya confirmado, preparar otra base exclusiva; no vaciar automáticamente la anterior.

Para producción, crear una base nueva en cPanel y sus variables privadas según [la guía de despliegue](despliegue-cpanel.md). Si el proveedor permite acceso remoto restringido, se puede transferir desde un entorno controlado. Si no lo permite, transferir primero a MariaDB local y exportar/restaurar esa base en la nueva base de cPanel con herramientas MariaDB/phpMyAdmin. No importar datos reales en la base de pruebas ni subir volcados a `public_html`.

Después de transferir, revisar conteos, referencias, precios, caracteres, login con la contraseña anterior y visibilidad pública. Mantener MongoDB y su respaldo hasta aceptar el corte. No alternar escrituras entre ambas bases: una vuelta atrás posterior a nuevas escrituras requiere conciliarlas.

## Operación y seguridad

- Login por username, hashes Argon2, cookies HttpOnly/Secure en producción y token CSRF se conservan.
- Los roles y el estado activo se consultan en cada petición autenticada.
- Las restricciones de último administrador activo y creación inicial usan un bloqueo transaccional compartido para impedir carreras.
- Las sesiones se invalidan al cambiar contraseña o desactivar un usuario. Su expiración se comprueba en cada consulta; `sessions:clean --apply` solo limpia las filas vencidas.
- `users:create-admin` sigue siendo interactivo, sin contraseñas predeterminadas. En producción exige `--allow-production` explícito.
- Crear respaldos de MariaDB y verificar la restauración. No mezclar los datos de la página antigua (`ritualco_2025`) con la aplicación.

## Pruebas

```powershell
pnpm.cmd --dir apps/api test
pnpm.cmd --dir apps/api test:e2e
```

Las pruebas activas se limitan a `src` y `test`. Las antiguas pruebas que dependían de proveedores Mongoose se conservan como referencia en `apps/api/legacy-mongodb`, excluidas de compilación y ejecución. La nueva suite verifica transferencias, rollback, referencias, UTF-8, endpoints públicos y privados, permisos, cookies y CSRF con una base MariaDB aislada.

Para ejecutar la suite desde otra máquina, configurar TEST_DB_HOST/PORT/USER/PASSWORD/DATABASE hacia MariaDB local con una base preparada llamada exactamente `ritual_coffee_test`. El usuario debe poder crear tablas dentro de esa base. No se acepta un host remoto ni una base de producción. En este workspace existe una configuración temporal de pruebas bajo `artifacts/`, ignorada por Git; tiene prioridad para esta ejecución y no se incluye en el paquete cPanel.
