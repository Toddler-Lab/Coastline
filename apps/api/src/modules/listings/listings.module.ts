import { Module } from '@nestjs/common';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';
import { ProvidersController } from './providers.controller';

@Module({
  controllers: [ListingsController, ProvidersController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
