import type { Role } from '@coastline/api-contracts';

/** Authenticated caller resolved by session cookie or local demo header. */
export interface Actor {
  id: string;
  username: string;
  name: string;
  email: string | null;
  phone?: string | null;
  mustChangePassword?: boolean;
  role: Role;
}
