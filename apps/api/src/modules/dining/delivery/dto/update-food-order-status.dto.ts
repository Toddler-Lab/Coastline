import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  FOOD_ORDER_STATUSES,
  type FoodOrderStatus,
  type UpdateFoodOrderStatusRequest,
} from '@coastline/api-contracts';

type KitchenSettableStatus = UpdateFoodOrderStatusRequest['status'];

/**
 * What the kitchen may request; the service applies the transition table.
 * Checkout alone moves an order in or out of a hold.
 */
export const SETTABLE_FOOD_ORDER_STATUSES = FOOD_ORDER_STATUSES.filter(
  (status): status is KitchenSettableStatus =>
    status !== 'PLACED' && status !== 'PENDING_PAYMENT' && status !== 'EXPIRED',
);

export class UpdateFoodOrderStatusDto implements UpdateFoodOrderStatusRequest {
  @IsIn(SETTABLE_FOOD_ORDER_STATUSES)
  status!: KitchenSettableStatus;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  reason?: string;
}
