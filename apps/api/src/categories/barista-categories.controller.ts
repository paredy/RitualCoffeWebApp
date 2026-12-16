import {
  Body,
  Controller,
  Inject,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';

@Controller('barista/categories')
@UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
export class BaristaCategoriesController {
  constructor(
    @Inject(CategoriesService) private readonly categories: CategoriesService,
  ) {}

  @Post()
  create(@Body() dto: CreateCategoryDto, @Query() _query: EmptyQueryDto) {
    return this.categories.create(dto);
  }
}
