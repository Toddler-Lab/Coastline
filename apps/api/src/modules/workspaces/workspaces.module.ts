import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { DiningAdminModule } from '../dining/admin/dining-admin.module';
import { DiningDeliveryModule } from '../dining/delivery/dining-delivery.module';
import { DiningReservationsModule } from '../dining/reservations/dining-reservations.module';
import { PaymentsModule } from '../payments/payments.module';
import { AdminBookingsController } from './admin-bookings.controller';
import { AdminListingsController } from './admin-listings.controller';
import { AdminPlacesController } from './admin-places.controller';
import { AdminPlacesService } from './admin-places.service';
import { AdminPlatformController } from './admin-platform.controller';
import { AdminPlatformService } from './admin-platform.service';
import { AdminProvidersController } from './admin-providers.controller';
import { DeskController } from './desk.controller';
import { PortalBookingsService } from './portal-bookings.service';
import { PortalListingsService } from './portal-listings.service';
import { ProviderController } from './provider.controller';
import { ProvidersPortalService } from './providers-portal.service';
import { WorkspaceScopeService } from './workspace-scope.service';

/**
 * Role-scoped operational portals (`/provider`, `/desk`, `/admin`).
 * Enforces server-side RBAC, `provider_members` (`OWNER` vs `STAFF`),
 * and `desk_assignments` destination boundaries across every booking and listing engine.
 */
@Module({
  imports: [
    BookingsModule,
    DiningAdminModule,
    DiningDeliveryModule,
    DiningReservationsModule,
    PaymentsModule,
  ],
  controllers: [
    ProviderController,
    DeskController,
    AdminPlacesController,
    AdminProvidersController,
    AdminListingsController,
    AdminBookingsController,
    AdminPlatformController,
  ],
  providers: [
    WorkspaceScopeService,
    AdminPlacesService,
    ProvidersPortalService,
    PortalListingsService,
    PortalBookingsService,
    AdminPlatformService,
  ],
  exports: [WorkspaceScopeService],
})
export class WorkspacesModule {}
