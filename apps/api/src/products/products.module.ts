import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { ProductsService } from './products.service.js';
import {
  PublicProductImagesController,
  PublicProductsController,
} from './public-products.controller.js';
import { BaristaProductsController } from './barista-products.controller.js';
import { ProductImageStorageService } from './product-image-storage.service.js';

@Module({
  imports: [AuthModule, CategoriesModule],
  controllers: [
    PublicProductsController,
    PublicProductImagesController,
    BaristaProductsController,
  ],
  providers: [ProductsService, ProductImageStorageService],
  exports: [],
})
export class ProductsModule {}
