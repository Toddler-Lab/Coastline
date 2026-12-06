import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MessagingModule } from '../messaging/messaging.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import {
  AdminReviewsController,
  ListingReviewsController,
  ProviderPublicReviewsController,
  ProviderReviewsController,
  ReviewsController,
} from './reviews.controller';
import { ReviewsService } from './reviews.service';

/** Reviews (WP-25): tourist reviews, provider replies, admin hide, listing ratings. */
@Module({
  imports: [AuditModule, WorkspacesModule, MessagingModule],
  controllers: [
    ListingReviewsController,
    ProviderPublicReviewsController,
    ReviewsController,
    ProviderReviewsController,
    AdminReviewsController,
  ],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
