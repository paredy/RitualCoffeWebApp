import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SqlDatabaseModule } from './database/sql/database.js';
import { databaseEnvFiles } from './database/config-paths.js';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CategoriesModule } from './categories/categories.module.js';
import { ProductsModule } from './products/products.module.js';
import { UsersModule } from './users/users.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';
import { AuditLogsModule } from './audit-logs/audit-logs.module.js';
import { CoffeeTypesModule } from './coffee-types/coffee-types.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SyrupsModule } from './syrups/syrups.module.js';
import { MenuGroupsModule } from './menu-groups/menu-groups.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: databaseEnvFiles(),
    }),

    SqlDatabaseModule,

    CategoriesModule,

    ProductsModule,
    UsersModule,
    OrdersModule,
    InvoicesModule,
    AuditLogsModule,
    CoffeeTypesModule,
    AuthModule,
    SyrupsModule,
    MenuGroupsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
