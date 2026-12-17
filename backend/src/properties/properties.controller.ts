import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CreatePropertyDto, PropertyQueryDto, ReorderImagesDto, UpdatePropertyDto } from './dto/property.dto';
import { PropertiesService } from './properties.service';

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE) || 8 * 1024 * 1024;

@ApiTags('Properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get()
  findAll(@Query() query: PropertyQueryDto) {
    return this.properties.findAll(query);
  }

  @Get('stats')
  getStats() {
    return this.properties.getStats();
  }

  @Get('features')
  listFeatures() {
    return this.properties.listFeatures();
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findMine(@GetUser('id') userId: string) {
    return this.properties.findByUser(userId);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(@Param('id', new ParseUUIDPipe()) id: string, @GetUser() user: AuthUser | null) {
    return this.properties.findOne(id, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { ttl: 60 * 60_000, limit: 30 } })
  create(@GetUser() user: AuthUser, @Body() dto: CreatePropertyDto) {
    return this.properties.create(user, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  update(@Param('id', new ParseUUIDPipe()) id: string, @GetUser() user: AuthUser, @Body() dto: UpdatePropertyDto) {
    return this.properties.update(id, user, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  remove(@Param('id', new ParseUUIDPipe()) id: string, @GetUser() user: AuthUser) {
    return this.properties.remove(id, user);
  }

  @Post(':id/images')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } })
  @Throttle({ default: { ttl: 60 * 60_000, limit: 60 } })
  @UseInterceptors(
    FilesInterceptor('images', 10, {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FILE_SIZE, files: 10 },
    }),
  )
  addImages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @GetUser() user: AuthUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.properties.addImages(id, user, files);
  }

  @Patch(':id/images/order')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  reorderImages(@Param('id', new ParseUUIDPipe()) id: string, @GetUser() user: AuthUser, @Body() dto: ReorderImagesDto) {
    return this.properties.reorderImages(id, user, dto.imageIds);
  }

  @Delete(':id/images/:imageId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  removeImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
    @GetUser() user: AuthUser,
  ) {
    return this.properties.removeImage(id, imageId, user);
  }
}
