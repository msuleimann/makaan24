import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { PropertiesService } from './properties.service';
import { CreatePropertyDto, UpdatePropertyDto } from './dto/property.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '@prisma/client';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

@ApiTags('Properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'إضافة عقار جديد' })
  @ApiResponse({ status: 201, description: 'تم إنشاء العقار بنجاح' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  create(@GetUser() user: User, @Body() createPropertyDto: CreatePropertyDto) {
    return this.propertiesService.create(user.id, createPropertyDto);
  }

  @Get()
  @ApiOperation({ summary: 'الحصول على جميع العقارات مع إمكانية التصفية' })
  @ApiResponse({ status: 200, description: 'قائمة العقارات' })
  @ApiQuery({ name: 'page', required: false, description: 'رقم الصفحة' })
  @ApiQuery({ name: 'limit', required: false, description: 'عدد العناصر في الصفحة' })
  @ApiQuery({ name: 'minPrice', required: false, description: 'الحد الأدنى للسعر' })
  @ApiQuery({ name: 'maxPrice', required: false, description: 'الحد الأقصى للسعر' })
  @ApiQuery({ name: 'minArea', required: false, description: 'الحد الأدنى للمساحة' })
  @ApiQuery({ name: 'maxArea', required: false, description: 'الحد الأقصى للمساحة' })
  @ApiQuery({ name: 'bedrooms', required: false, description: 'عدد غرف النوم' })
  @ApiQuery({ name: 'bathrooms', required: false, description: 'عدد الحمامات' })
  @ApiQuery({ name: 'type', required: false, description: 'نوع العقار' })
  @ApiQuery({ name: 'city', required: false, description: 'المدينة' })
  findAll(@Query() query: any) {
    return this.propertiesService.findAll(query);
  }

  @Get('featured')
  @ApiOperation({ summary: 'الحصول على العقارات المميزة' })
  @ApiResponse({ status: 200, description: 'قائمة العقارات المميزة' })
  @ApiQuery({ name: 'limit', required: false, description: 'عدد العقارات المميزة' })
  getFeatured(@Query('limit') limit?: string) {
    const limitNumber = limit ? parseInt(limit, 10) : 6;
    return this.propertiesService.getFeatured(limitNumber);
  }

  @Get('stats')
  @ApiOperation({ summary: 'الحصول على إحصائيات العقارات' })
  @ApiResponse({ status: 200, description: 'إحصائيات العقارات' })
  getStats() {
    return this.propertiesService.getStats();
  }

  @Get('my-properties')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'الحصول على عقارات المستخدم الحالي' })
  @ApiResponse({ status: 200, description: 'قائمة عقارات المستخدم' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  getMyProperties(@GetUser() user: User) {
    return this.propertiesService.findByUser(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'الحصول على عقار محدد' })
  @ApiResponse({ status: 200, description: 'تفاصيل العقار' })
  @ApiResponse({ status: 404, description: 'العقار غير موجود' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.propertiesService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'تحديث عقار' })
  @ApiResponse({ status: 200, description: 'تم تحديث العقار بنجاح' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  @ApiResponse({ status: 403, description: 'ممنوع' })
  @ApiResponse({ status: 404, description: 'العقار غير موجود' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @GetUser() user: User,
    @Body() updatePropertyDto: UpdatePropertyDto,
  ) {
    return this.propertiesService.update(id, user.id, user.role, updatePropertyDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'حذف عقار' })
  @ApiResponse({ status: 200, description: 'تم حذف العقار بنجاح' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  @ApiResponse({ status: 403, description: 'ممنوع' })
  @ApiResponse({ status: 404, description: 'العقار غير موجود' })
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.propertiesService.remove(id, user.id, user.role);
  }

  @Post(':id/features/:featureId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'إضافة ميزة للعقار' })
  @ApiResponse({ status: 201, description: 'تم إضافة الميزة بنجاح' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  addFeature(
    @Param('id', ParseUUIDPipe) propertyId: string,
    @Param('featureId', ParseUUIDPipe) featureId: string,
  ) {
    return this.propertiesService.addFeature(propertyId, featureId);
  }

  @Delete(':id/features/:featureId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'إزالة ميزة من العقار' })
  @ApiResponse({ status: 200, description: 'تم إزالة الميزة بنجاح' })
  @ApiResponse({ status: 401, description: 'غير مصرح' })
  removeFeature(
    @Param('id', ParseUUIDPipe) propertyId: string,
    @Param('featureId', ParseUUIDPipe) featureId: string,
  ) {
    return this.propertiesService.removeFeature(propertyId, featureId);
  }
}

