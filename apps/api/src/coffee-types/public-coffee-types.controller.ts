import { Controller, Get, Inject, Query } from '@nestjs/common';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { CoffeeTypesService } from './coffee-types.service.js';

@Controller('coffee-types')
export class PublicCoffeeTypesController {
  constructor(
    @Inject(CoffeeTypesService)
    private readonly coffeeTypes: CoffeeTypesService,
  ) {}

  @Get()
  list(@Query() _query: EmptyQueryDto) {
    return this.coffeeTypes.listPublic();
  }
}
