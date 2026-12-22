import { Body, Controller, Get, Inject, Param, Put, UseGuards } from '@nestjs/common';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { MenuGroupsService } from './menu-groups.service.js';
import { UpdateMenuGroupDto } from './dto/update-menu-group.dto.js';

@Controller('menu/groups')
export class PublicMenuGroupsController {
  constructor(@Inject(MenuGroupsService) private readonly groups: MenuGroupsService) {}

  @Get()
  list() {
    return this.groups.list();
  }
}

@Controller('barista/menu-groups')
export class BaristaMenuGroupsController {
  constructor(@Inject(MenuGroupsService) private readonly groups: MenuGroupsService) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  list() {
    return this.groups.listForBarista();
  }

  @Put(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard)
  update(@Param('id') id: string, @Body() dto: UpdateMenuGroupDto) {
    return this.groups.update(id, dto);
  }
}
