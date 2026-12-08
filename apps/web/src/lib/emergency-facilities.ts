import type { NearbyItemDto } from '@coastline/api-contracts';
const EMERGENCY_KINDS = new Set([
  'HOSPITAL',
  'FIRST_AID',
  'FIRST_AID_POST',
  'LIFEGUARD',
  'LIFEGUARD_POST',
]);
/** Use operator-classified public facilities; do not infer medical services from names. */
export function emergencyFacilities(items: NearbyItemDto[], destination?: string): NearbyItemDto[] {
  return items
    .filter(
      (item) =>
        item.type === 'FACILITY' &&
        (!destination || item.destinationSlug === destination) &&
        typeof item.attributes.facilityKind === 'string' &&
        EMERGENCY_KINDS.has(item.attributes.facilityKind.toUpperCase().replace(/[\s-]+/g, '_')),
    )
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}
