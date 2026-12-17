import { IsEmail, IsNotEmpty, IsString, MinLength, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ 
    description: 'البريد الإلكتروني للمستخدم',
    example: 'user@makaan24.com'
  })
  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح' })
  @IsNotEmpty({ message: 'البريد الإلكتروني مطلوب' })
  email: string = '';

  @ApiProperty({ 
    description: 'كلمة المرور',
    example: '123456',
    minLength: 6
  })
  @IsString({ message: 'كلمة المرور يجب أن تكون نصية' })
  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  @MinLength(6, { message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' })
  password: string = '';
}

export class RegisterDto {
  @ApiProperty({ 
    description: 'اسم المستخدم الكامل',
    example: 'أحمد محمد'
  })
  @IsString({ message: 'الاسم يجب أن يكون نصياً' })
  @IsNotEmpty({ message: 'الاسم مطلوب' })
  name: string = '';

  @ApiProperty({ 
    description: 'البريد الإلكتروني للمستخدم',
    example: 'ahmed@makaan24.com'
  })
  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح' })
  @IsNotEmpty({ message: 'البريد الإلكتروني مطلوب' })
  email: string = '';

  @ApiProperty({ 
    description: 'كلمة المرور',
    example: '123456',
    minLength: 6
  })
  @IsString({ message: 'كلمة المرور يجب أن تكون نصية' })
  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  @MinLength(6, { message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' })
  password: string = '';

  @ApiProperty({ 
    description: 'رقم الهاتف',
    example: '+963 11 000 0000',
    required: false
  })
  @IsString({ message: 'رقم الهاتف يجب أن يكون نصياً' })
  @IsOptional()
  phone?: string;
}

