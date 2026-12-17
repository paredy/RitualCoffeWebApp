import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { SqlDatabase, insertRow, newId } from '../database/sql/database.js';
import { SESSION_TOKEN_PATTERN } from './auth.constants.js';
import { AuthSettings } from './auth-settings.service.js';
import { PasswordService } from './password.service.js';
import { LoginRateLimiter } from './login-rate-limiter.service.js';
import type {
  AuthResponseDto,
  AuthUserResponseDto,
} from './dto/auth-user-response.dto.js';

export const hashSessionToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export const csrfForSession = (token: string) =>
  createHmac('sha256', token)
    .update('ritual-coffee-csrf-v1')
    .digest('base64url');
export interface SqlUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'admin' | 'barista';
  isActive: number;
  passwordHash: string;
  lastLoginAt: Date | null;
}
const view = (user: SqlUser): AuthUserResponseDto => ({
  id: user.id,
  name: user.name,
  username: user.username,
  role: user.role,
});

@Injectable()
export class AuthService {
  constructor(
    @Inject(SqlDatabase) private readonly db: SqlDatabase,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(AuthSettings) private readonly settings: AuthSettings,
    @Inject(LoginRateLimiter) private readonly rateLimiter: LoginRateLimiter,
  ) {}
  async login(
    username: string,
    password: string,
    ip: string,
    previousToken?: string,
  ): Promise<{ token: string; response: AuthResponseDto }> {
    this.rateLimiter.consume(ip, username);
    const [user] = await this.db.query<SqlUser>(
      'SELECT id,name,username,email,role,isActive,passwordHash,lastLoginAt FROM users WHERE username=?',
      [username],
    );
    const valid = await this.passwords.verify(user?.passwordHash, password);
    if (!valid || !user || !user.isActive)
      throw new UnauthorizedException('Credenciales inválidas');
    const token = randomBytes(32).toString('base64url');
    const current = await this.db.transaction(async (db) => {
      const [currentUser] = await db.query<SqlUser>(
        'SELECT id,name,username,email,role,isActive,passwordHash,lastLoginAt FROM users WHERE id=? FOR UPDATE',
        [user.id],
      );
      if (
        !currentUser?.isActive ||
        currentUser.passwordHash !== user.passwordHash
      )
        throw new UnauthorizedException('Credenciales inválidas');
      await db.execute('UPDATE users SET lastLoginAt=? WHERE id=?', [
        new Date(),
        user.id,
      ]);
      await insertRow(db, 'sessions', {
        id: newId(),
        tokenHash: hashSessionToken(token),
        userId: user.id,
        expiresAt: new Date(
          Date.now() + this.settings.sessionTtlSeconds * 1000,
        ),
      });
      if (previousToken && SESSION_TOKEN_PATTERN.test(previousToken))
        await db.execute('DELETE FROM sessions WHERE tokenHash=?', [
          hashSessionToken(previousToken),
        ]);
      return currentUser;
    });
    return {
      token,
      response: { data: view(current), csrfToken: csrfForSession(token) },
    };
  }
  async authenticate(token: string | undefined): Promise<AuthResponseDto> {
    if (!token || !SESSION_TOKEN_PATTERN.test(token))
      throw new UnauthorizedException('Sesión no válida');
    const [user] = await this.db.query<SqlUser>(
      'SELECT u.id,u.name,u.username,u.role FROM sessions s JOIN users u ON u.id=s.userId WHERE s.tokenHash=? AND s.expiresAt>? AND u.isActive=1',
      [hashSessionToken(token), new Date()],
    );
    if (!user) throw new UnauthorizedException('Sesión no válida');
    return { data: view(user), csrfToken: csrfForSession(token) };
  }
  async revoke(token: string) {
    await this.db.execute('DELETE FROM sessions WHERE tokenHash=?', [
      hashSessionToken(token),
    ]);
  }
}
