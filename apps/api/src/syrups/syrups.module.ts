import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PublicSyrupsController } from './public-syrups.controller.js';
import { BaristaSyrupsController } from './barista-syrups.controller.js';
import { SyrupsService } from './syrups.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PublicSyrupsController, BaristaSyrupsController],
  providers: [SyrupsService],
  exports: [SyrupsService],
})
export class SyrupsModule {}
