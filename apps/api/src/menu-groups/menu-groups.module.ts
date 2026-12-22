import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BaristaMenuGroupsController, PublicMenuGroupsController } from './menu-groups.controller.js';
import { MenuGroupsService } from './menu-groups.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PublicMenuGroupsController, BaristaMenuGroupsController],
  providers: [MenuGroupsService],
})
export class MenuGroupsModule {}
