import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'مرحباً بك في منصة Makaan24 العقارية! 🏠';
  }

  getHealth(): object {
    return {
      status: 'OK',
      message: 'خادم Makaan24 يعمل بشكل طبيعي',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    };
  }
}

