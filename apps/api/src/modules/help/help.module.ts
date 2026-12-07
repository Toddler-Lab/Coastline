import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MessagingModule } from '../messaging/messaging.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { ComplaintsCloseJob } from './complaints-close.job';
import {
  AdminComplaintsController,
  ComplaintsController,
  DeskComplaintsController,
} from './complaints.controller';
import { ComplaintsService } from './complaints.service';
import { LostFoundExpiryJob } from './lost-found-expiry.job';
import {
  AdminLostFoundController,
  DeskLostFoundController,
  LostFoundController,
  ProviderLostFoundController,
} from './lost-found.controller';
import { LostFoundService } from './lost-found.service';

/** Help: lost and found (WP-21) and complaints (WP-22, desk queue WP-23). */
@Module({
  imports: [AuditModule, WorkspacesModule, MessagingModule],
  controllers: [
    LostFoundController,
    DeskLostFoundController,
    ProviderLostFoundController,
    AdminLostFoundController,
    ComplaintsController,
    DeskComplaintsController,
    AdminComplaintsController,
  ],
  providers: [LostFoundService, LostFoundExpiryJob, ComplaintsService, ComplaintsCloseJob],
  exports: [LostFoundService, ComplaintsService],
})
export class HelpModule {}
