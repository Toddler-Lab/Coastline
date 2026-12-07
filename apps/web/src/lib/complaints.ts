import type {
  AssignComplaintRequest,
  ComplaintAction,
  ComplaintCategory,
  ComplaintNoteRequest,
  ComplaintOwnDto,
  ComplaintStaffDto,
  ComplaintStatus,
  CreateComplaintRequest,
  MediaDto,
} from '@coastline/api-contracts';
import { clientApi } from './api';
import type { Tone } from './tone';
import type { Language } from './i18n';

/* -------------------------------------------------------------------------- */
/* Labels and tones                                                           */
/* -------------------------------------------------------------------------- */

export const COMPLAINT_CATEGORY_LABEL: Record<ComplaintCategory, string> = {
  OVERCHARGING: 'Overcharging',
  SAFETY: 'Safety',
  CLEANLINESS: 'Cleanliness',
  LISTING_WRONG: 'A listing is wrong',
  PROVIDER_CONDUCT: 'A provider behaved badly',
  PAYMENT: 'Payment or refund',
  OTHER: 'Something else',
};

/** Visitor wording: what is happening, not internal jargon. */
export const COMPLAINT_STATUS: Record<ComplaintStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Received', tone: 'info' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'primary' },
  IN_PROGRESS: { label: 'In progress', tone: 'primary' },
  ESCALATED: { label: 'With Coastline operations', tone: 'warn' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

/** Staff wording for queues. */
export const COMPLAINT_STAFF_STATUS: Record<ComplaintStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Open', tone: 'info' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'primary' },
  IN_PROGRESS: { label: 'In progress', tone: 'primary' },
  ESCALATED: { label: 'Escalated', tone: 'warn' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

export const COMPLAINT_ACTION_LABEL: Record<ComplaintAction, string> = {
  CREATED: 'Complaint filed',
  ACKNOWLEDGED: 'Acknowledged',
  NOTE: 'Note',
  ESCALATED: 'Escalated to Coastline operations',
  ASSIGNED: 'Assigned',
  RESOLVED: 'Resolved',
  REOPENED: 'Reopened',
  CLOSED: 'Closed',
};

const COMPLAINT_CATEGORY_LABEL_BN: Record<ComplaintCategory, string> = {
  OVERCHARGING: 'অতিরিক্ত দাম',
  SAFETY: 'নিরাপত্তা',
  CLEANLINESS: 'পরিচ্ছন্নতা',
  LISTING_WRONG: 'লিস্টিংয়ে ভুল তথ্য',
  PROVIDER_CONDUCT: 'সেবাদাতার খারাপ আচরণ',
  PAYMENT: 'পেমেন্ট বা রিফান্ড',
  OTHER: 'অন্য কিছু',
};

const COMPLAINT_STATUS_BN: Record<ComplaintStatus, string> = {
  OPEN: 'গৃহীত',
  ACKNOWLEDGED: 'স্বীকৃত',
  IN_PROGRESS: 'কাজ চলছে',
  ESCALATED: 'কোস্টলাইন অপারেশনসের কাছে',
  RESOLVED: 'সমাধান হয়েছে',
  CLOSED: 'বন্ধ',
};

const COMPLAINT_ACTION_LABEL_BN: Record<ComplaintAction, string> = {
  CREATED: 'অভিযোগ জমা হয়েছে',
  ACKNOWLEDGED: 'স্বীকৃত',
  NOTE: 'নোট',
  ESCALATED: 'কোস্টলাইন অপারেশনসে পাঠানো হয়েছে',
  ASSIGNED: 'দায়িত্ব দেওয়া হয়েছে',
  RESOLVED: 'সমাধান হয়েছে',
  REOPENED: 'আবার খোলা হয়েছে',
  CLOSED: 'বন্ধ',
};

export function complaintCategoryLabel(category: ComplaintCategory, lang: Language = 'en'): string {
  return (lang === 'bn' ? COMPLAINT_CATEGORY_LABEL_BN : COMPLAINT_CATEGORY_LABEL)[category];
}

/** Visitor-facing status in the active language. */
export function complaintStatus(
  status: ComplaintStatus,
  lang: Language = 'en',
): { label: string; tone: Tone } {
  const base = COMPLAINT_STATUS[status];
  return lang === 'bn' ? { ...base, label: COMPLAINT_STATUS_BN[status] } : base;
}

export function complaintActionLabel(action: ComplaintAction, lang: Language = 'en'): string {
  return (lang === 'bn' ? COMPLAINT_ACTION_LABEL_BN : COMPLAINT_ACTION_LABEL)[action];
}

/** Private photos go through the authorised proxy that forwards the session. */
export function complaintPhotoSrc(id: string, size: 'thumb' | 'medium' | 'full' = 'thumb') {
  return `/lost-found-photo/${id}?size=${size}`;
}

/* -------------------------------------------------------------------------- */
/* Client actions                                                             */
/* -------------------------------------------------------------------------- */

function idempotencyHeaders(): HeadersInit {
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { 'Idempotency-Key': key };
}

const post = <T>(path: string, body: object = {}, idempotent = false) =>
  clientApi<T>(path, {
    method: 'POST',
    headers: idempotent ? idempotencyHeaders() : undefined,
    body: JSON.stringify(body),
  });

const enc = encodeURIComponent;

/** Uploads one image as a private complaint photo. */
export async function uploadComplaintPhoto(file: File): Promise<MediaDto> {
  const form = new FormData();
  form.append('file', file);
  form.append('purpose', 'COMPLAINT');
  return clientApi<MediaDto>('/media', { method: 'POST', body: form });
}

export type StaffBase = '/desk/complaints' | '/admin/complaints';

export const complaintsApi = {
  create: (input: CreateComplaintRequest) => post<ComplaintOwnDto>('/complaints', input, true),
  reopen: (ref: string, reason: string) =>
    post<ComplaintOwnDto>(`/complaints/${enc(ref)}/reopen`, { reason }),

  acknowledge: (ref: string) => post<ComplaintStaffDto>(`/desk/complaints/${enc(ref)}/acknowledge`),
  escalate: (ref: string, reason: string) =>
    post<ComplaintStaffDto>(`/desk/complaints/${enc(ref)}/escalate`, { reason }),
  note: (base: StaffBase, ref: string, input: ComplaintNoteRequest) =>
    post<ComplaintStaffDto>(`${base}/${enc(ref)}/note`, input),
  resolve: (base: StaffBase, ref: string, resolution: string) =>
    post<ComplaintStaffDto>(`${base}/${enc(ref)}/resolve`, { resolution }),
  assign: (ref: string, input: AssignComplaintRequest) =>
    post<ComplaintStaffDto>(`/admin/complaints/${enc(ref)}/assign`, input),
};
