import type {
  ComplaintOwnDto,
  ComplaintOwnSummaryDto,
  ComplaintStaffDto,
  ComplaintStaffQuery,
  ComplaintStaffRowDto,
} from '@coastline/api-contracts';
import { serverApi } from './server-api';
import type { StaffBase } from './complaints';
import { isNotFound } from './places-server';

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

export function loadMyComplaints(userId: string): Promise<ComplaintOwnSummaryDto[]> {
  return serverApi<ComplaintOwnSummaryDto[]>('/complaints/me', userId);
}

/** Null when the complaint does not exist or is not the viewer's own. */
export async function loadMyComplaint(
  ref: string,
  userId: string,
): Promise<ComplaintOwnDto | null> {
  try {
    return await serverApi<ComplaintOwnDto>(`/complaints/${encodeURIComponent(ref)}`, userId);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export function loadComplaintQueue(
  userId: string,
  base: StaffBase,
  params: ComplaintStaffQuery = {},
): Promise<ComplaintStaffRowDto[]> {
  return serverApi<ComplaintStaffRowDto[]>(
    `${base}${query(params as Record<string, string | undefined>)}`,
    userId,
  );
}

/** Null when missing or outside the viewer's desk scope. */
export async function loadStaffComplaint(
  userId: string,
  base: StaffBase,
  ref: string,
): Promise<ComplaintStaffDto | null> {
  try {
    return await serverApi<ComplaintStaffDto>(`${base}/${encodeURIComponent(ref)}`, userId);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}
