import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { ProductsService } from './products.service.js';
import { PublicProductsController } from './public-products.controller.js';
import { BaristaProductsController } from './barista-products.controller.js';

@Module({
  imports: [AuthModule, CategoriesModule],
  controllers: [PublicProductsController, BaristaProductsController],
  providers: [ProductsService],
  exports: [],
})
export class ProductsModule {}
