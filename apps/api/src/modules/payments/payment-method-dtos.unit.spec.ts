import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  AcceptBidDto,
  DirectBookPhotographerDto,
  SelectJobPhotosDto,
} from '../photographers/dto/photographers.dto';
import { PayRideDto } from '../rides/dto/rides.dto';

/** Request DTOs that carry an optional checkout payment method. */
const CASES = [
  {
    name: 'DirectBookPhotographerDto',
    dto: DirectBookPhotographerDto,
    base: {
      packageId: '00000000-0000-4000-8000-000000000001',
      shootDate: '2099-01-01',
      timeSlot: 'MORNING',
    },
  },
  { name: 'AcceptBidDto', dto: AcceptBidDto, base: {} },
  { name: 'SelectJobPhotosDto', dto: SelectJobPhotosDto, base: {} },
  { name: 'PayRideDto', dto: PayRideDto, base: {} },
] as const;

async function methodErrors(dto: (typeof CASES)[number]['dto'], body: object) {
  const errors = await validate(plainToInstance(dto as new () => object, body));
  return errors.filter((error) => error.property === 'paymentMethod');
}

describe('payment method on photographer and ride requests', () => {
  for (const { name, dto, base } of CASES) {
    it(`${name} accepts checkout methods or none`, async () => {
      for (const paymentMethod of ['BKASH', 'NAGAD', 'CARD']) {
        expect(await methodErrors(dto, { ...base, paymentMethod })).toEqual([]);
      }
      expect(await methodErrors(dto, base)).toEqual([]);
    });

    it(`${name} rejects the retired MOCK alias and unknown methods`, async () => {
      for (const paymentMethod of ['MOCK', 'PAY_AT_VENUE', 'bkash', 42]) {
        expect(await methodErrors(dto, { ...base, paymentMethod })).toHaveLength(1);
      }
    });
  }
});
