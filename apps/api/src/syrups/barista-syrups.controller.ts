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
import {
  CreateSyrupDto,
  UpdateAllSyrupsPriceDto,
  UpdateSyrupDto,
} from './dto/syrup.dto.js';
import { SyrupsService } from './syrups.service.js';

@Controller('barista/syrups')
export class BaristaSyrupsController {
  constructor(@Inject(SyrupsService) private readonly syrups: SyrupsService) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  list(@Query() _query: EmptyQueryDto) {
    return this.syrups.listAll();
  }

  @Post()
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  create(@Body() dto: CreateSyrupDto, @Query() _query: EmptyQueryDto) {
    return this.syrups.create(dto);
  }

  @Patch('price')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  updateAllPrices(
    @Body() dto: UpdateAllSyrupsPriceDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.syrups.updateAllPrices(dto.price);
  }

  @Put(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSyrupDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.syrups.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  delete(@Param('id') id: string, @Query() _query: EmptyQueryDto) {
    return this.syrups.delete(id);
  }
}
