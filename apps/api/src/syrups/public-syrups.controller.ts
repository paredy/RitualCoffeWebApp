import { Controller, Get, Inject, Query } from '@nestjs/common';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { SyrupsService } from './syrups.service.js';

@Controller('menu/syrups')
export class PublicSyrupsController {
  constructor(@Inject(SyrupsService) private readonly syrups: SyrupsService) {}

  @Get()
  list(@Query() _query: EmptyQueryDto) {
    return this.syrups.listPublic();
  }
}
