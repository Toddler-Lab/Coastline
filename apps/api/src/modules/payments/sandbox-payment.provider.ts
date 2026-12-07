import { Injectable } from '@nestjs/common';
import type { PaymentProvider, PaymentRequest, PaymentResult } from './payment-provider';

/**
 * Sandbox adapter: approves every immediate charge and refund and moves no
 * money. A checkout charge waits on the sandbox gateway screen, where the
 * tourist approves or declines it (`POST /payments/sandbox/{externalRef}/...`). It behaves like a live provider in every other respect: same
 * statuses, same records. References are derived from the Coastline reference
 * alone, so a retry with the same request returns the same result.
 */
@Injectable()
export class SandboxPaymentProvider implements PaymentProvider {
  readonly name = 'SANDBOX';

  async charge(request: PaymentRequest): Promise<PaymentResult> {
    return { status: 'SUCCEEDED', externalRef: `SBX-${request.reference}` };
  }

  async startCharge(request: PaymentRequest): Promise<PaymentResult> {
    return { status: 'PENDING', externalRef: `SBX-${request.reference}` };
  }

  async refund(request: PaymentRequest): Promise<PaymentResult> {
    return { status: 'SUCCEEDED', externalRef: `SBX-REFUND-${request.reference}` };
  }
}
