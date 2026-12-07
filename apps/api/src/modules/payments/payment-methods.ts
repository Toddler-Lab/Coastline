import type { CheckoutPaymentMethod, PaymentMethodDto } from '@coastline/api-contracts';
import { CHECKOUT_PAYMENT_METHODS } from '@coastline/api-contracts';

const PAYMENT_METHOD_LABELS: Record<CheckoutPaymentMethod, string> = {
  BKASH: 'bKash',
  NAGAD: 'Nagad',
  CARD: 'Card',
};

/** Methods checkout may offer, so clients never hard-code them. */
export function paymentMethodOptions(): PaymentMethodDto[] {
  return CHECKOUT_PAYMENT_METHODS.map((code) => ({ code, label: PAYMENT_METHOD_LABELS[code] }));
}
