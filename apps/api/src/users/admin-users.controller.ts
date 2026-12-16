import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { AuthOriginGuard } from '../auth/guards/auth-origin.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { CsrfGuard } from '../auth/guards/csrf.guard.js';
import { AdminGuard } from '../auth/guards/admin.guard.js';
import { CreateStaffUserDto } from './dto/create-staff-user.dto.js';
import { UpdateUserCredentialsDto } from './dto/update-user-credentials.dto.js';
import { UpdateUserRoleDto } from './dto/update-user-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UsersService } from './users.service.js';

@Controller('admin/users')
export class AdminUsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get()
  @UseGuards(SessionAuthGuard, AdminGuard)
  list(@Query() _query: EmptyQueryDto) {
    return this.users.listAll();
  }

  @Post()
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard, AdminGuard)
  create(@Body() dto: CreateStaffUserDto, @Query() _query: EmptyQueryDto) {
    return this.users.createUser(dto);
  }

  @Patch(':id')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard, AdminGuard)
  updateCredentials(
    @Param('id') id: string,
    @Body() dto: UpdateUserCredentialsDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.users.updateCredentials(id, dto);
  }

  @Patch(':id/role')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard, AdminGuard)
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.users.updateRole(id, dto.role);
  }

  @Patch(':id/status')
  @UseGuards(AuthOriginGuard, SessionAuthGuard, CsrfGuard, AdminGuard)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.users.updateStatus(id, dto.isActive);
  }
}
