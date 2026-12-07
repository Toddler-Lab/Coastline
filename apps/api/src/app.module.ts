import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { validateEnvironment } from './config/env.validation';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './common/auth/auth.module';
import { IdempotencyModule } from './common/idempotency/idempotency.module';
import { DemoAuthGuard } from './common/auth/demo-auth.guard';
import { RolesGuard } from './common/auth/roles.guard';
import { AuditModule } from './modules/audit/audit.module';
import { HealthModule } from './health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { HotelsModule } from './modules/hotels/hotels.module';
import { DiningModule } from './modules/dining/dining.module';
import { PlacesModule } from './modules/places/places.module';
import { WorkspacesModule } from './modules/workspaces/workspaces.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { SavedModule } from './modules/saved/saved.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PhotographersModule } from './modules/photographers/photographers.module';
import { ListingsModule } from './modules/listings/listings.module';
import { OfferingsModule } from './modules/offerings/offerings.module';
import { MediaModule } from './modules/media/media.module';
import { SearchModule } from './modules/search/search.module';
import { RidesModule } from './modules/rides/rides.module';
import { TourPlannerModule } from './modules/tour-planner/tour-planner.module';
import { FinanceModule } from './modules/finance/finance.module';
import { HelpModule } from './modules/help/help.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { VirtualGuideModule } from './modules/virtual-guide/virtual-guide.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { AuthModule as UserAuthModule } from './modules/auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      validate: validateEnvironment,
    }),
    PrismaModule,
    AuthModule,
    IdempotencyModule,
    AuditModule,
    HealthModule,
    IdentityModule,
    CatalogueModule,
    PaymentsModule,
    BookingsModule,
    HotelsModule,
    DiningModule,
    PlacesModule,
    WorkspacesModule,
    CheckoutModule,
    SavedModule,
    PhotographersModule,
    ListingsModule,
    OfferingsModule,
    MediaModule,
    SearchModule,
    RidesModule,
    TourPlannerModule,
    HelpModule,
    FinanceModule,
    MessagingModule,
    VirtualGuideModule,
    ReviewsModule,
    UserAuthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: DemoAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
