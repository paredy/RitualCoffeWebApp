import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { PasswordService } from '../auth/password.service.js';
import { Session } from '../auth/schemas/session.schema.js';
import { User, type UserDocument } from './schemas/user.schema.js';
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

function toStaffUserView(user: UserDocument): StaffUserView {
  return {
    id: user._id.toString(),
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @Inject(PasswordService) private readonly passwords: PasswordService,
  ) {}

  async listAll(): Promise<{ data: StaffUserView[] }> {
    const docs = await this.users
      .find({})
      .sort({ role: 1, name: 1 })
      .exec();
    return { data: docs.map(toStaffUserView) };
  }

  async createUser(dto: CreateStaffUserDto): Promise<{ data: StaffUserView }> {
    const existing = await this.users
      .findOne({
        $or: [{ username: dto.username }, { email: dto.email }],
      })
      .exec();

    if (existing) {
      if (existing.username === dto.username) {
        throw new ConflictException('Ya existe un usuario con ese username');
      }
      throw new ConflictException('Ya existe un usuario con ese email');
    }

    const passwordHash = await this.passwords.hash(dto.password);
    const created = await this.users.create({
      name: dto.name,
      username: dto.username,
      email: dto.email,
      passwordHash,
      role: dto.role ?? 'barista',
      isActive: true,
    });

    return { data: toStaffUserView(created) };
  }

  async updateRole(
    id: string,
    newRole: 'admin' | 'barista',
  ): Promise<{ data: StaffUserView }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Identificador de usuario no válido');
    }

    const user = await this.users.findById(id).exec();
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (user.role === 'admin' && newRole !== 'admin' && user.isActive) {
      const otherActiveAdmins = await this.users.countDocuments({
        _id: { $ne: user._id },
        role: 'admin',
        isActive: true,
      });
      if (otherActiveAdmins < 1) {
        throw new BadRequestException(
          'Debe haber al menos un administrador activo en el sistema',
        );
      }
    }

    user.role = newRole;
    await user.save();
    return { data: toStaffUserView(user) };
  }

  async updateStatus(
    id: string,
    isActive: boolean,
  ): Promise<{ data: StaffUserView }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Identificador de usuario no válido');
    }

    const user = await this.users.findById(id).exec();
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (user.role === 'admin' && !isActive && user.isActive) {
      const otherActiveAdmins = await this.users.countDocuments({
        _id: { $ne: user._id },
        role: 'admin',
        isActive: true,
      });
      if (otherActiveAdmins < 1) {
        throw new BadRequestException(
          'No se puede desactivar al último administrador activo',
        );
      }
    }

    user.isActive = isActive;
    await user.save();

    if (!isActive) {
      await this.sessions.deleteMany({ userId: user._id }).exec();
    }

    return { data: toStaffUserView(user) };
  }

  async updateCredentials(
    id: string,
    dto: UpdateUserCredentialsDto,
  ): Promise<{ data: StaffUserView }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Identificador de usuario no válido');
    }

    const user = await this.users.findById(id).exec();
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (dto.username !== undefined && dto.username !== user.username) {
      const conflict = await this.users
        .findOne({ username: dto.username, _id: { $ne: user._id } })
        .exec();
      if (conflict) {
        throw new ConflictException('Ya existe un usuario con ese username');
      }
      user.username = dto.username;
    }

    let passwordChanged = false;
    if (dto.password !== undefined) {
      user.passwordHash = await this.passwords.hash(dto.password);
      passwordChanged = true;
    }

    await user.save();

    if (passwordChanged) {
      await this.sessions.deleteMany({ userId: user._id }).exec();
    }

    return { data: toStaffUserView(user) };
  }
}
