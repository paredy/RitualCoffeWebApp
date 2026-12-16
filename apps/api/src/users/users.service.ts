import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SqlDatabase,
  duplicateSql,
  insertRow,
  newId,
  validId,
  type SqlExecutor,
} from '../database/sql/database.js';
import { PasswordService } from '../auth/password.service.js';
import type { SqlUser } from '../auth/auth.service.js';
import type { CreateStaffUserDto } from './dto/create-staff-user.dto.js';
import type { UpdateUserCredentialsDto } from './dto/update-user-credentials.dto.js';

export interface StaffUserView {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'admin' | 'barista';
  isActive: boolean;
  lastLoginAt: Date | null;
}
const columns = 'id,name,username,email,role,isActive,lastLoginAt';
const view = (row: SqlUser): StaffUserView => ({
  id: row.id,
  name: row.name,
  username: row.username,
  email: row.email,
  role: row.role,
  isActive: Boolean(row.isActive),
  lastLoginAt: row.lastLoginAt,
});

@Injectable()
export class UsersService {
  constructor(
    @Inject(SqlDatabase) private readonly db: SqlDatabase,
    @Inject(PasswordService) private readonly passwords: PasswordService,
  ) {}
  async listAll() {
    return {
      data: (
        await this.db.query<SqlUser>(
          `SELECT ${columns} FROM users ORDER BY role,name,id`,
        )
      ).map(view),
    };
  }
  private conflict(error: unknown): never {
    if (duplicateSql(error))
      throw new ConflictException(
        'Ya existe un usuario con ese username o email',
      );
    throw error;
  }
  async createUser(dto: CreateStaffUserDto) {
    const id = newId();
    const passwordHash = await this.passwords.hash(dto.password);
    try {
      await insertRow(this.db, 'users', {
        id,
        name: dto.name,
        username: dto.username,
        email: dto.email,
        passwordHash,
        role: dto.role ?? 'barista',
        isActive: true,
      });
    } catch (error) {
      this.conflict(error);
    }
    return this.get(id);
  }
  private async get(id: string, db: SqlExecutor = this.db, lock = false) {
    if (!validId(id))
      throw new BadRequestException('Identificador de usuario no válido');
    const [row] = await db.query<SqlUser>(
      `SELECT ${columns} FROM users WHERE id=?${lock ? ' FOR UPDATE' : ''}`,
      [id],
    );
    if (!row) throw new NotFoundException('Usuario no encontrado');
    return { data: view(row) };
  }
  private async policy(
    id: string,
    field: 'role' | 'isActive',
    value: string | boolean,
  ) {
    return this.db.transaction(async (db) => {
      await db.query(
        "SELECT name FROM app_locks WHERE name='admin-policy' FOR UPDATE",
      );
      const { data: user } = await this.get(id, db, true);
      const removes = field === 'role' ? value !== 'admin' : value === false;
      if (user.role === 'admin' && user.isActive && removes) {
        const others = await db.query<{ id: string }>(
          "SELECT id FROM users WHERE role='admin' AND isActive=1 AND id<>? FOR UPDATE",
          [id],
        );
        if (!others.length)
          throw new BadRequestException(
            'Debe haber al menos un administrador activo en el sistema',
          );
      }
      await db.execute(`UPDATE users SET ${field}=? WHERE id=?`, [value, id]);
      if (field === 'isActive' && value === false)
        await db.execute('DELETE FROM sessions WHERE userId=?', [id]);
      return this.get(id, db);
    });
  }
  async updateRole(id: string, role: 'admin' | 'barista') {
    return this.policy(id, 'role', role);
  }
  async updateStatus(id: string, isActive: boolean) {
    return this.policy(id, 'isActive', isActive);
  }
  async updateCredentials(id: string, dto: UpdateUserCredentialsDto) {
    const passwordHash =
      dto.password === undefined
        ? undefined
        : await this.passwords.hash(dto.password);
    try {
      return await this.db.transaction(async (db) => {
        await this.get(id, db, true);
        if (dto.username !== undefined)
          await db.execute('UPDATE users SET username=? WHERE id=?', [
            dto.username,
            id,
          ]);
        if (passwordHash) {
          await db.execute('UPDATE users SET passwordHash=? WHERE id=?', [
            passwordHash,
            id,
          ]);
          await db.execute('DELETE FROM sessions WHERE userId=?', [id]);
        }
        return this.get(id, db);
      });
    } catch (error) {
      this.conflict(error);
    }
  }
}
