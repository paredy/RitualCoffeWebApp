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
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

@Controller('barista/products')
export class BaristaProductsController {
  constructor(
    @Inject(ProductsService) private readonly products: ProductsService,
  ) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  list(@Query() _query: EmptyQueryDto) {
    return this.products.listBarista();
  }

  @Post()
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Put(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Patch(':id/toggle-availability')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  toggleAvailability(@Param('id') id: string) {
    return this.products.toggleAvailability(id);
  }

  @Delete(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  delete(@Param('id') id: string) {
    return this.products.delete(id);
  }
}
