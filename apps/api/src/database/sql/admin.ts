import { ConflictException } from '@nestjs/common';
import { PasswordService } from '../../auth/password.service.js';
import { validateAdminInput } from '../../users/create-initial-admin.js';
import type { CreateAdminDto } from '../../users/dto/create-admin.dto.js';
import {
  duplicateSql,
  insertRow,
  newId,
  type SqlDatabase,
} from './database.js';

export async function createSqlAdmin(db: SqlDatabase, input: CreateAdminDto) {
  const data = await validateAdminInput(input);
  const passwordHash = await new PasswordService().hash(data.password);
  try {
    return await db.transaction(async (connection) => {
      await connection.query(
        "SELECT name FROM app_locks WHERE name='admin-policy' FOR UPDATE",
      );
      const existing = await connection.query(
        "SELECT id FROM users WHERE role='admin' LIMIT 1",
      );
      if (existing.length)
        throw new ConflictException(
          'Ya existe un administrador; no se modificó ninguna cuenta',
        );
      const id = newId();
      await insertRow(connection, 'users', {
        id,
        name: data.name,
        username: data.username,
        email: data.email,
        passwordHash,
        role: 'admin',
        isActive: true,
      });
      return {
        id,
        name: data.name,
        username: data.username,
        role: 'admin' as const,
      };
    });
  } catch (error) {
    if (duplicateSql(error))
      throw new ConflictException(
        'Ya existe un usuario con ese username o email',
      );
    throw error;
  }
}
