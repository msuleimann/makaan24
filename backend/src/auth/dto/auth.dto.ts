import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

export const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
export const PHONE = /^\+?[0-9 ()-]{6,20}$/;
const PASSWORD_RULE = /^(?=.*[A-Za-z\u0600-\u06FF])(?=.*\d).+$/;

class PasswordField {
  @ApiProperty({ minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  @Matches(PASSWORD_RULE, { message: 'password must contain letters and numbers' })
  password: string;
}

export class LoginDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class MfaLoginDto {
  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  mfaToken: string;

  @ApiProperty({ description: '6-digit code or a recovery code' })
  @IsString()
  @Length(6, 20)
  code: string;
}

export class RegisterDto extends PasswordField {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty()
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiPropertyOptional({ enum: ['ar', 'de', 'en'] })
  @IsOptional()
  @IsIn(['ar', 'de', 'en'])
  locale?: string;

  @ApiProperty({ description: 'Must be true: acceptance of terms and privacy notice' })
  @IsBoolean()
  acceptTerms: boolean;
}

export class EmailDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class TokenDto {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  token: string;
}

export class ResetPasswordDto extends PasswordField {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  token: string;
}

export class ChangePasswordDto extends PasswordField {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  currentPassword: string;
}

export class ChangeEmailDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  newEmail: string;

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  currentPassword: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ description: 'Private phone, never shown publicly' })
  @Transform(trim)
  @IsOptional()
  @Matches(PHONE, { message: 'phone must be a valid phone number' })
  phone?: string;

  @ApiPropertyOptional({ description: 'Phone number you want to publish on listings (opt-in)' })
  @Transform(trim)
  @IsOptional()
  // Shown to other people and used for tel:/WhatsApp links, so it must be international (+49…, +963…, 0049…).
  @Matches(/^$|^(\+|00)[1-9][0-9 ()-]{6,18}$/, { message: 'publicPhone must be in international format, e.g. +49 170 1234567 or +963 9…' })
  publicPhone?: string;

  @ApiPropertyOptional({ enum: ['ar', 'de', 'en'] })
  @IsOptional()
  @IsIn(['ar', 'de', 'en'])
  locale?: string;
}

export class CodeDto {
  @ApiProperty()
  @IsString()
  @Length(6, 20)
  code: string;
}

export class PasswordConfirmDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  password: string;
}

export class SetupAccountDto extends PasswordField {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  token: string;
}
