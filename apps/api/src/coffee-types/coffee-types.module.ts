import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { CoffeeType, CoffeeTypeSchema } from './schemas/coffee-type.schema.js';
import { CoffeeTypesService } from './coffee-types.service.js';
import { PublicCoffeeTypesController } from './public-coffee-types.controller.js';
import { BaristaCoffeeTypesController } from './barista-coffee-types.controller.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: CoffeeType.name, schema: CoffeeTypeSchema },
    ]),
  ],
  controllers: [PublicCoffeeTypesController, BaristaCoffeeTypesController],
  providers: [CoffeeTypesService],
  exports: [MongooseModule],
})
export class CoffeeTypesModule {}
