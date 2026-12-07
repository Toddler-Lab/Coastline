import type { Actor } from '../common/auth/actor';

declare global {
  namespace Express {
    interface Request {
      actor?: Actor;
      sessionId?: string;
      csrfToken?: string;
      authMethod?: 'session' | 'demo';
      requestId?: string;
    }
  }
}

export {};
