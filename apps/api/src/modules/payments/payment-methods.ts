import type { PaymentMethod, PaymentMethodDto } from '@coastline/api-contracts';
import { PAYMENT_METHODS } from '@coastline/api-contracts';

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BKASH: 'bKash',
  NAGAD: 'Nagad',
  CARD: 'Card',
};

/** Methods checkout may offer, so clients never hard-code them. */
export function paymentMethodOptions(): PaymentMethodDto[] {
  return PAYMENT_METHODS.map((code) => ({ code, label: PAYMENT_METHOD_LABELS[code] }));
}
