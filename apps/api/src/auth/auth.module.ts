import { forwardRef, Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthSettings } from './auth-settings.service.js';
import { PasswordService } from './password.service.js';
import { LoginRateLimiter } from './login-rate-limiter.service.js';
import { AuthOriginGuard } from './guards/auth-origin.guard.js';
import { SessionAuthGuard } from './guards/session-auth.guard.js';
import { CsrfGuard } from './guards/csrf.guard.js';
import { AdminGuard } from './guards/admin.guard.js';

@Module({
  imports: [forwardRef(() => UsersModule)],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSettings,
    PasswordService,
    LoginRateLimiter,
    AuthOriginGuard,
    SessionAuthGuard,
    CsrfGuard,
    AdminGuard,
  ],
  exports: [
    AuthService,
    AuthSettings,
    PasswordService,
    SessionAuthGuard,
    AuthOriginGuard,
    CsrfGuard,
    AdminGuard,
  ],
})
export class AuthModule {}
