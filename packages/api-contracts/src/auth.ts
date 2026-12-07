import type { SessionUser } from './index';

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface RegisterRequest {
  name: string;
  username: string;
  email: string;
  password: string;
  phone?: string | null;
}

export interface LoginRequest {
  /** Username or email address. */
  identifier: string;
  password: string;
}

export interface UpdateProfileRequest {
  name?: string;
  email?: string;
  phone?: string | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface AuthSessionResponse {
  user: SessionUser;
  csrfToken: string;
}

export interface UsernameAvailabilityResponse {
  username: string;
  available: boolean;
}

export interface AdminResetPasswordResponse {
  userId: string;
  username: string;
  temporaryPassword: string;
}
