import { Global, Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { StorageService } from './storage.service';

@Global()
@Module({ providers: [StorageService], controllers: [MediaController], exports: [StorageService] })
export class StorageModule {}
