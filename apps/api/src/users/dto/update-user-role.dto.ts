import { IsIn } from 'class-validator';

export class UpdateUserRoleDto {
  @IsIn(['admin', 'barista'])
  role!: 'admin' | 'barista';
}
