import { Module } from '@nestjs/common';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';
import { NotificationsService } from './notifications.service';

/**
 * In-app conversations, messages, and notifications (WP-24).
 */
@Module({
  imports: [WorkspacesModule],
  controllers: [MessagingController],
  providers: [MessagingService, NotificationsService],
  exports: [MessagingService, NotificationsService],
})
export class MessagingModule {}
