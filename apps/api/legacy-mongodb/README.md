# Referencia anterior de MongoDB

Estos servicios y pruebas se conservan como referencia de los contratos anteriores. No se compilan ni ejecutan como parte del backend MariaDB. Las pruebas nuevas de MariaDB sustituyen las pruebas de integración que dependían de `getModelToken` y de consultas MongoDB.

Los esquemas Mongoose originales permanecen en `src/**/schemas` exclusivamente para validar la transferencia de los documentos existentes y sus pruebas. Mongoose y `@nestjs/mongoose` son dependencias de desarrollo y no se incluyen en el paquete de producción. La API ya no abre conexiones MongoDB.

No ejecutar estos archivos contra la nueva aplicación: los proveedores de persistencia cambiaron. El esquema SQL activo está en `src/database/sql/schema.ts`. No eliminar la base MongoDB hasta verificar la transferencia y conservar un respaldo.
