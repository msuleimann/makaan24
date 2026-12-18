import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Auth } from '../auth/guards/roles.guard';
import { CreatePropertyDto, ListingActionDto, PropertyQueryDto, ReorderImagesDto, UpdatePropertyDto } from './dto/property.dto';
import { PropertiesService } from './properties.service';

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE) || 8 * 1024 * 1024;
const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('Properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  search(@Query() query: PropertyQueryDto) {
    return this.properties.search(query);
  }

  @Get('map')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  map(@Query() query: PropertyQueryDto) {
    return this.properties.mapPoints(query);
  }

  @Get('stats')
  stats() {
    return this.properties.stats();
  }

  @Get('features')
  features() {
    return this.properties.listFeatures();
  }

  @Get('sitemap')
  sitemap() {
    return this.properties.sitemap();
  }

  @Get('mine')
  @Auth()
  mine(@GetUser() user: AuthUser) {
    return this.properties.findMine(user);
  }

  @Get('mine/stats')
  @Auth()
  mineStats(@GetUser() user: AuthUser) {
    return this.properties.mineStats(user);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 120 } })
  findOne(@Param('id', uuid) id: string, @GetUser() user: AuthUser | null) {
    return this.properties.findOne(id, user);
  }

  @Post(':id/view')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  view(@Param('id', uuid) id: string) {
    return this.properties.recordView(id);
  }

  @Post()
  @Auth()
  @Throttle({ default: { ttl: 60 * 60_000, limit: 30 } })
  create(@GetUser() user: AuthUser, @Body() dto: CreatePropertyDto) {
    return this.properties.create(user, dto);
  }

  @Patch(':id')
  @Auth()
  update(@Param('id', uuid) id: string, @GetUser() user: AuthUser, @Body() dto: UpdatePropertyDto) {
    return this.properties.update(id, user, dto);
  }

  @Post(':id/status')
  @Auth()
  @HttpCode(200)
  transition(@Param('id', uuid) id: string, @GetUser() user: AuthUser, @Body() dto: ListingActionDto) {
    return this.properties.transition(id, user, dto.action);
  }

  @Delete(':id')
  @Auth()
  remove(@Param('id', uuid) id: string, @GetUser() user: AuthUser) {
    return this.properties.remove(id, user);
  }

  @Post(':id/images')
  @Auth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } })
  @Throttle({ default: { ttl: 60 * 60_000, limit: 60 } })
  @UseInterceptors(FilesInterceptor('images', 5, { storage: memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 5, fields: 5, parts: 10 } }))
  addImages(@Param('id', uuid) id: string, @GetUser() user: AuthUser, @UploadedFiles() files: Express.Multer.File[]) {
    return this.properties.addImages(id, user, files);
  }

  @Patch(':id/images/order')
  @Auth()
  reorder(@Param('id', uuid) id: string, @GetUser() user: AuthUser, @Body() dto: ReorderImagesDto) {
    return this.properties.reorderImages(id, user, dto.imageIds);
  }

  @Delete(':id/images/:imageId')
  @Auth()
  removeImage(@Param('id', uuid) id: string, @Param('imageId', uuid) imageId: string, @GetUser() user: AuthUser) {
    return this.properties.removeImage(id, imageId, user);
  }
}
