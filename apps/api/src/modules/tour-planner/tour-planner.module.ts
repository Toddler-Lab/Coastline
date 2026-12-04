import { Module } from '@nestjs/common';
import { NominatimGeocodingProvider } from './adapters/nominatim-geocoding.provider';
import { OsrmRouteProvider } from './adapters/osrm-route.provider';
import { OverpassPlaceDiscoveryProvider } from './adapters/overpass-place-discovery.provider';
import { TourPlannerController } from './tour-planner.controller';
import { TourPlannerService } from './tour-planner.service';

@Module({
  controllers: [TourPlannerController],
  providers: [
    NominatimGeocodingProvider,
    OsrmRouteProvider,
    OverpassPlaceDiscoveryProvider,
    TourPlannerService,
  ],
  exports: [TourPlannerService],
})
export class TourPlannerModule {}
