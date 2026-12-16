import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { CoffeeTypesService } from './coffee-types.service.js';
import { CreateCoffeeTypeDto } from './dto/create-coffee-type.dto.js';
import { UpdateCoffeeTypeDto } from './dto/update-coffee-type.dto.js';
import { CoffeeTypeIdDto } from './dto/coffee-type-id.dto.js';
import { CoffeeTypePublicationDto } from './dto/coffee-type-publication.dto.js';

@Controller('barista/coffee-types')
export class BaristaCoffeeTypesController {
  constructor(
    @Inject(CoffeeTypesService)
    private readonly coffeeTypes: CoffeeTypesService,
  ) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  list(@Query() _query: EmptyQueryDto) {
    return this.coffeeTypes.listAll();
  }

  @Post()
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  create(@Body() dto: CreateCoffeeTypeDto, @Query() _query: EmptyQueryDto) {
    return this.coffeeTypes.create(dto);
  }

  @Put(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  update(
    @Param() params: CoffeeTypeIdDto,
    @Body() dto: UpdateCoffeeTypeDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.coffeeTypes.update(params.id, dto);
  }

  @Patch(':id/publication')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  setPublication(
    @Param() params: CoffeeTypeIdDto,
    @Body() dto: CoffeeTypePublicationDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.coffeeTypes.setPublication(params.id, dto.isPublished);
  }

  @Delete(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  delete(
    @Param() params: CoffeeTypeIdDto,
    @Body() _body: EmptyQueryDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.coffeeTypes.delete(params.id);
  }
}
