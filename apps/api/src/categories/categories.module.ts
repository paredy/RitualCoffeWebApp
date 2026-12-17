import { Module } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';
import { PublicCategoriesController } from './public-categories.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { BaristaCategoriesController } from './barista-categories.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [PublicCategoriesController, BaristaCategoriesController],
  providers: [CategoriesService],
  exports: [],
})
export class CategoriesModule {}
