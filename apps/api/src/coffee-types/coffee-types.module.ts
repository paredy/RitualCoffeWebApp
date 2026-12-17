import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CoffeeTypesService } from './coffee-types.service.js';
import { PublicCoffeeTypesController } from './public-coffee-types.controller.js';
import { BaristaCoffeeTypesController } from './barista-coffee-types.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [PublicCoffeeTypesController, BaristaCoffeeTypesController],
  providers: [CoffeeTypesService],
  exports: [],
})
export class CoffeeTypesModule {}
