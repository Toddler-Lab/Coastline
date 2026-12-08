import type {
  AuthSessionResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  SessionUser,
  UpdateProfileRequest,
  UsernameAvailabilityResponse,
} from '@coastline/api-contracts';
import { clearDemoUser, clientApi } from './api';

export async function registerAccount(input: RegisterRequest): Promise<AuthSessionResponse> {
  clearDemoUser();
  return clientApi<AuthSessionResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginAccount(input: LoginRequest): Promise<AuthSessionResponse> {
  clearDemoUser();
  return clientApi<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function logoutAccount(): Promise<void> {
  try {
    await clientApi('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore errors if session already expired
  }
  clearDemoUser();
}

export async function logoutAllSessions(): Promise<void> {
  await clientApi('/auth/logout-all', { method: 'POST' });
  clearDemoUser();
}

export async function checkUsernameAvailable(
  username: string,
): Promise<UsernameAvailabilityResponse> {
  return clientApi<UsernameAvailabilityResponse>(
    `/auth/username-available?username=${encodeURIComponent(username)}`,
  );
}

export async function updateAccountProfile(input: UpdateProfileRequest): Promise<SessionUser> {
  return clientApi<SessionUser>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function changeAccountPassword(
  input: ChangePasswordRequest,
): Promise<AuthSessionResponse> {
  return clientApi<AuthSessionResponse>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Ensures redirect targets stay within the app and never loop back to auth pages. */
export function sanitizeNextPath(next?: string | null): string | null {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (
    trimmed.startsWith('/sign-in') ||
    trimmed.startsWith('/sign-up') ||
    trimmed.startsWith('/login')
  ) {
    return null;
  }
  return trimmed;
}
