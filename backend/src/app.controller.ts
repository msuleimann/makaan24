import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'الصفحة الرئيسية للـ API' })
  @ApiResponse({ status: 200, description: 'رسالة ترحيب' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @ApiOperation({ summary: 'فحص حالة الخادم' })
  @ApiResponse({ status: 200, description: 'حالة الخادم' })
  getHealth(): object {
    return this.appService.getHealth();
  }
}

