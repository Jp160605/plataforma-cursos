import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../users/entities/user.entity';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  @IsNotEmpty()
  fullName: string;

  @IsIn([UserRole.ALUMNO, UserRole.INSTRUCTOR], {
    message: 'Solo se permite el registro público con rol ALUMNO o INSTRUCTOR',
  })
  @IsOptional()
  role?: UserRole.ALUMNO | UserRole.INSTRUCTOR;
}