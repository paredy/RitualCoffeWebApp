import {
  Body,
  Controller,
  Delete,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

@Controller('barista/products')
@UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
export class BaristaProductsController {
  constructor(
    @Inject(ProductsService) private readonly products: ProductsService,
  ) {}

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Patch(':id/toggle-availability')
  toggleAvailability(@Param('id') id: string) {
    return this.products.toggleAvailability(id);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.products.delete(id);
  }
}
