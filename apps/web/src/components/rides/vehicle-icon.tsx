import { Bike, Bus, Car, Compass, TramFront, type LucideProps } from '@/components/ui/icons';
import type { VehicleType } from '@/lib/rides-data';

export function VehicleIcon({
  type,
  ...props
}: { type: VehicleType } & LucideProps) {
  switch (type) {
    case 'BIKE':
      return <Bike aria-hidden {...props} />;
    case 'TOMTOM_CNG':
      return <TramFront aria-hidden {...props} />;
    case 'CAR':
      return <Car aria-hidden {...props} />;
    case 'MICROBUS':
      return <Bus aria-hidden {...props} />;
    case 'JEEP':
      return <Compass aria-hidden {...props} />;
  }
}
