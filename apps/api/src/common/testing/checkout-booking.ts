import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { CheckoutDto, CheckoutKind, PaymentMethod } from '@coastline/api-contracts';
import { auth } from './integration-fixture';

const API = '/api/v1';

const DETAIL_PATH: Record<CheckoutKind, (ref: string) => string> = {
  photo: (ref) => `/photo-jobs/${ref}`,
  ride: () => '/rides/jobs/me',
  sunbed: (ref) => `/orders/${ref}`,
  stay: (ref) => `/orders/${ref}`,
  table: (ref) => `/dining/reservations/${ref}`,
  food: (ref) => `/dining/food-orders/${ref}`,
  activity: (ref) => `/bookings/${ref}`,
};

export interface BookingResponse {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  /** The checkout as it ended, when the hold was created. */
  checkout?: CheckoutDto;
}

export interface BookingOptions {
  method?: PaymentMethod;
  /** Sent on the hold, as a client retrying a booking would. */
  idempotencyKey?: string;
  /** `x-request-id` sent on the hold, recorded on its audit event. */
  requestId?: string;
}

/**
 * A booking request made the only way a tourist can since pay-at-once was
 * retired: hold through `POST /checkout`, pay, approve on the sandbox gateway.
 * Awaiting it (or `.expect(status)`) answers like the engine's old create
 * endpoint: 201 with the engine's own DTO, or the error of the step that
 * failed (the hold's validation and conflict errors are the engine's own).
 */
export class CheckoutBooking implements PromiseLike<BookingResponse> {
  private result?: Promise<BookingResponse>;

  constructor(
    private readonly app: INestApplication,
    private readonly user: string | null,
    private readonly kind: CheckoutKind,
    private readonly body: object,
    private readonly options: BookingOptions = {},
  ) {}

  then<A = BookingResponse, B = never>(
    onFulfilled?: ((value: BookingResponse) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.run().then(onFulfilled, onRejected);
  }

  /** Like supertest's `.expect(status)`: rejects with the body when it differs. */
  async expect(status: number): Promise<BookingResponse> {
    const response = await this.run();
    if (response.status !== status) {
      throw new Error(
        `expected ${status}, got ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    return response;
  }

  private run(): Promise<BookingResponse> {
    this.result ??= this.book();
    return this.result;
  }

  private async book(): Promise<BookingResponse> {
    const server = this.app.getHttpServer();
    const withUser = (test: request.Test) => (this.user ? test.set(auth(this.user)) : test);

    const holdRequest = withUser(request(server).post(`${API}/checkout`));
    if (this.options.idempotencyKey) {
      holdRequest.set('Idempotency-Key', this.options.idempotencyKey);
    }
    if (this.options.requestId) {
      holdRequest.set('x-request-id', this.options.requestId);
    }
    const hold = await holdRequest.send({ kind: this.kind, request: this.body });
    if (hold.status !== 201) {
      return { status: hold.status, body: hold.body };
    }
    let checkout = hold.body.data as CheckoutDto;

    if (checkout.status === 'PENDING_PAYMENT') {
      const pay = await withUser(request(server).post(`${API}/checkout/${checkout.ref}/pay`)).send({
        method: this.options.method ?? 'BKASH',
      });
      if (pay.status !== 200) {
        return { status: pay.status, body: pay.body, checkout };
      }
      checkout = pay.body.data as CheckoutDto;
      if (checkout.gateway) {
        const approve = await withUser(
          request(server).post(`${API}/payments/sandbox/${checkout.gateway.externalRef}/approve`),
        );
        if (approve.status !== 200) {
          return { status: approve.status, body: approve.body, checkout };
        }
        checkout = approve.body.data as CheckoutDto;
      }
    }

    const detail = await withUser(
      request(server).get(`${API}${DETAIL_PATH[this.kind](checkout.ref)}`),
    );
    return { status: detail.status === 200 ? 201 : detail.status, body: detail.body, checkout };
  }
}

/** Books through checkout; see {@link CheckoutBooking}. */
export function bookThroughCheckout(
  app: INestApplication,
  user: string | null,
  kind: CheckoutKind,
  body: object,
  options?: BookingOptions,
): CheckoutBooking {
  return new CheckoutBooking(app, user, kind, body, options);
}
