import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CategoriesService } from './categories.service.js';
import { PublicCategoriesController } from './public-categories.controller.js';
import { Category, CategorySchema } from './schemas/category.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { BaristaCategoriesController } from './barista-categories.controller.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      {
        name: Category.name,
        schema: CategorySchema,
      },
    ]),
  ],
  controllers: [PublicCategoriesController, BaristaCategoriesController],
  providers: [CategoriesService],
  exports: [MongooseModule],
})
export class CategoriesModule {}
