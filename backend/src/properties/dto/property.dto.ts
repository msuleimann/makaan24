import { IsString, IsNotEmpty, IsNumber, Min, IsOptional, IsEnum } from 'class-validator';
import { PropertyType, PropertyStatus } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePropertyDto {
  @ApiProperty({ 
    description: 'عنوان العقار',
    example: 'شقة فاخرة في دمشق الجديدة'
  })
  @IsString({ message: 'العنوان يجب أن يكون نصياً' })
  @IsNotEmpty({ message: 'العنوان مطلوب' })
  title: string = '';

  @ApiProperty({ 
    description: 'وصف العقار',
    example: 'شقة مميزة بإطلالة رائعة على دمشق، تحتوي على جميع وسائل الراحة الحديثة'
  })
  @IsString({ message: 'الوصف يجب أن يكون نصياً' })
  @IsNotEmpty({ message: 'الوصف مطلوب' })
  description: string = '';

  @ApiProperty({ 
    description: 'سعر العقار بالليرة السورية',
    example: 150000000
  })
  @IsNumber({}, { message: 'السعر يجب أن يكون رقماً' })
  @Min(0, { message: 'السعر يجب أن يكون أكبر من أو يساوي 0' })
  price: number = 0;

  @ApiProperty({ 
    description: 'مساحة العقار بالمتر المربع',
    example: 120
  })
  @IsNumber({}, { message: 'المساحة يجب أن تكون رقماً' })
  @Min(0, { message: 'المساحة يجب أن تكون أكبر من أو تساوي 0' })
  area: number = 0;

  @ApiProperty({ 
    description: 'عدد غرف النوم',
    example: 3
  })
  @IsNumber({}, { message: 'عدد غرف النوم يجب أن يكون رقماً' })
  @Min(0, { message: 'عدد غرف النوم يجب أن يكون أكبر من أو يساوي 0' })
  bedrooms: number = 0;

  @ApiProperty({ 
    description: 'عدد الحمامات',
    example: 2
  })
  @IsNumber({}, { message: 'عدد الحمامات يجب أن يكون رقماً' })
  @Min(0, { message: 'عدد الحمامات يجب أن يكون أكبر من أو يساوي 0' })
  bathrooms: number = 0;

  @ApiProperty({ 
    description: 'نوع العقار',
    enum: PropertyType,
    example: PropertyType.APARTMENT
  })
  @IsEnum(PropertyType, { message: 'نوع العقار غير صالح' })
  type: PropertyType = PropertyType.APARTMENT;

  @ApiProperty({ 
    description: 'عنوان العقار',
    example: 'شارع الثورة، دمشق الجديدة'
  })
  @IsString({ message: 'العنوان يجب أن يكون نصياً' })
  @IsNotEmpty({ message: 'العنوان مطلوب' })
  address: string = '';

  @ApiProperty({ 
    description: 'المدينة',
    example: 'دمشق'
  })
  @IsString({ message: 'المدينة يجب أن تكون نصية' })
  @IsNotEmpty({ message: 'المدينة مطلوبة' })
  city: string = '';

  @ApiProperty({ 
    description: 'البلد',
    example: 'سوريا'
  })
  @IsString({ message: 'البلد يجب أن يكون نصياً' })
  @IsNotEmpty({ message: 'البلد مطلوب' })
  country: string = '';

  @ApiProperty({ 
    description: 'حالة العقار',
    enum: PropertyStatus,
    example: PropertyStatus.AVAILABLE,
    required: false
  })
  @IsEnum(PropertyStatus, { message: 'حالة العقار غير صالحة' })
  @IsOptional()
  status?: PropertyStatus;
}

export class UpdatePropertyDto {
  @ApiProperty({ 
    description: 'عنوان العقار',
    required: false
  })
  @IsString({ message: 'العنوان يجب أن يكون نصياً' })
  @IsOptional()
  title?: string;

  @ApiProperty({ 
    description: 'وصف العقار',
    required: false
  })
  @IsString({ message: 'الوصف يجب أن يكون نصياً' })
  @IsOptional()
  description?: string;

  @ApiProperty({ 
    description: 'سعر العقار',
    required: false
  })
  @IsNumber({}, { message: 'السعر يجب أن يكون رقماً' })
  @Min(0, { message: 'السعر يجب أن يكون أكبر من أو يساوي 0' })
  @IsOptional()
  price?: number;

  @ApiProperty({ 
    description: 'مساحة العقار',
    required: false
  })
  @IsNumber({}, { message: 'المساحة يجب أن تكون رقماً' })
  @Min(0, { message: 'المساحة يجب أن تكون أكبر من أو تساوي 0' })
  @IsOptional()
  area?: number;

  @ApiProperty({ 
    description: 'عدد غرف النوم',
    required: false
  })
  @IsNumber({}, { message: 'عدد غرف النوم يجب أن يكون رقماً' })
  @Min(0, { message: 'عدد غرف النوم يجب أن يكون أكبر من أو يساوي 0' })
  @IsOptional()
  bedrooms?: number;

  @ApiProperty({ 
    description: 'عدد الحمامات',
    required: false
  })
  @IsNumber({}, { message: 'عدد الحمامات يجب أن يكون رقماً' })
  @Min(0, { message: 'عدد الحمامات يجب أن يكون أكبر من أو يساوي 0' })
  @IsOptional()
  bathrooms?: number;

  @ApiProperty({ 
    description: 'نوع العقار',
    enum: PropertyType,
    required: false
  })
  @IsEnum(PropertyType, { message: 'نوع العقار غير صالح' })
  @IsOptional()
  type?: PropertyType;

  @ApiProperty({ 
    description: 'حالة العقار',
    enum: PropertyStatus,
    required: false
  })
  @IsEnum(PropertyStatus, { message: 'حالة العقار غير صالحة' })
  @IsOptional()
  status?: PropertyStatus;

  @ApiProperty({ 
    description: 'عنوان العقار',
    required: false
  })
  @IsString({ message: 'العنوان يجب أن يكون نصياً' })
  @IsOptional()
  address?: string;

  @ApiProperty({ 
    description: 'المدينة',
    required: false
  })
  @IsString({ message: 'المدينة يجب أن تكون نصية' })
  @IsOptional()
  city?: string;

  @ApiProperty({ 
    description: 'البلد',
    required: false
  })
  @IsString({ message: 'البلد يجب أن يكون نصياً' })
  @IsOptional()
  country?: string;
}

