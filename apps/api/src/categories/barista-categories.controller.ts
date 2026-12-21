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
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Controller('barista/categories')
export class BaristaCategoriesController {
  constructor(
    @Inject(CategoriesService) private readonly categories: CategoriesService,
  ) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  list() {
    return this.categories.listAll();
  }

  @Post()
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  create(@Body() dto: CreateCategoryDto, @Query() _query: EmptyQueryDto) {
    return this.categories.create(dto);
  }

  @Put(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  update(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Patch(':id/toggle-active')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  toggleActive(@Param('id') id: string) {
    return this.categories.toggleActive(id);
  }

  @Delete(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  delete(@Param('id') id: string) {
    return this.categories.delete(id);
  }
}
