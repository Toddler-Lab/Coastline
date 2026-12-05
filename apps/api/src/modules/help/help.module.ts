import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { LostFoundExpiryJob } from './lost-found-expiry.job';
import {
  AdminLostFoundController,
  DeskLostFoundController,
  LostFoundController,
  ProviderLostFoundController,
} from './lost-found.controller';
import { LostFoundService } from './lost-found.service';

/** Help: lost and found (WP-21). Complaints (WP-22) join this module later. */
@Module({
  imports: [AuditModule, WorkspacesModule],
  controllers: [
    LostFoundController,
    DeskLostFoundController,
    ProviderLostFoundController,
    AdminLostFoundController,
  ],
  providers: [LostFoundService, LostFoundExpiryJob],
  exports: [LostFoundService],
})
export class HelpModule {}
