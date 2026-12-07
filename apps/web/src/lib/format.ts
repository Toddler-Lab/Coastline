import type { Language } from './i18n';

/** Dhaka is UTC+6 all year. Shared by server and client so hydration matches. */
export const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function toDhaka(date: Date): Date {
  return new Date(date.getTime() + DHAKA_OFFSET_MS);
}

export function dhakaDateKey(date: Date = new Date()): string {
  return toDhaka(date).toISOString().slice(0, 10);
}

export function addDays(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T00:00:00.000Z`);
  return new Date(base.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round(
    (Date.parse(`${toKey}T00:00:00.000Z`) - Date.parse(`${fromKey}T00:00:00.000Z`)) / 86_400_000,
  );
}

export function isDateKey(value: string | undefined | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** "2024" -> "২০২৪": every ASCII digit becomes a Bangla digit. */
export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

/** Bangla digits when Bangla is active, the text unchanged otherwise. */
export function localizeDigits(value: string | number, lang: Language = 'en'): string {
  return lang === 'bn' ? toBanglaDigits(value) : String(value);
}

/**
 * Grouped number. English uses 1,234,567; Bangla uses South Asian grouping with Bangla digits
 * (১২,৩৪,৫৬৭). Grouping is done by hand so the server and every browser agree.
 */
export function formatNumber(value: number, lang: Language = 'en', fractionDigits = 0): string {
  const negative = value < 0;
  const [whole, fraction] = Math.abs(value).toFixed(fractionDigits).split('.');
  let grouped: string;
  if (lang === 'bn' && whole.length > 3) {
    const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${head},${whole.slice(-3)}`;
  } else {
    grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const text = `${negative ? '-' : ''}${grouped}${fraction ? `.${fraction}` : ''}`;
  return localizeDigits(text, lang);
}

const BN_WEEKDAYS_SHORT = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'];
const BN_WEEKDAYS_LONG = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];
const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function banglaDate(dateKey: string, long: boolean): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const weekday = (long ? BN_WEEKDAYS_LONG : BN_WEEKDAYS_SHORT)[date.getUTCDay()];
  return `${weekday}, ${toBanglaDigits(date.getUTCDate())} ${BN_MONTHS[date.getUTCMonth()]}`;
}

/** "Sat 23 Nov" · "শনি, ২৩ নভেম্বর" */
export function formatDateKey(dateKey: string, lang: Language = 'en'): string {
  if (lang === 'bn') return banglaDate(dateKey, false);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

/** "Saturday 23 November" · "শনিবার, ২৩ নভেম্বর" */
export function formatLongDateKey(dateKey: string, lang: Language = 'en'): string {
  if (lang === 'bn') return banglaDate(dateKey, true);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

/** "Today", "Tomorrow" or "Sat 23 Nov", relative to a Dhaka date key. */
export function relativeDateLabel(
  dateKey: string,
  today: string = dhakaDateKey(),
  lang: Language = 'en',
): string {
  const bn = lang === 'bn';
  if (dateKey === today) return bn ? 'আজ' : 'Today';
  if (dateKey === addDays(today, 1)) return bn ? 'আগামীকাল' : 'Tomorrow';
  if (dateKey === addDays(today, -1)) return bn ? 'গতকাল' : 'Yesterday';
  return formatDateKey(dateKey, lang);
}

/** Bangla part of the day for a 24-hour clock hour, as times are spoken in Bangladesh. */
function banglaDayPart(hour: number): string {
  if (hour >= 4 && hour < 6) return 'ভোর';
  if (hour >= 6 && hour < 12) return 'সকাল';
  if (hour >= 12 && hour < 15) return 'দুপুর';
  if (hour >= 15 && hour < 18) return 'বিকাল';
  if (hour >= 18 && hour < 20) return 'সন্ধ্যা';
  return 'রাত';
}

/**
 * 12-hour clock label for a Dhaka wall-clock hour: 0 -> "12 am", 14 -> "2 pm", 24 -> "12 am".
 * Bangla: 14 -> "দুপুর ২টা", 9:30 -> "সকাল ৯:৩০".
 */
export function hourLabel(hour: number, minute = 0, lang: Language = 'en'): string {
  const h = ((hour % 24) + 24) % 24;
  const twelve = h % 12 === 0 ? 12 : h % 12;
  if (lang === 'bn') {
    const clock = minute ? `${twelve}:${String(minute).padStart(2, '0')}` : `${twelve}টা`;
    return `${banglaDayPart(h)} ${toBanglaDigits(clock)}`;
  }
  const suffix = h < 12 ? 'am' : 'pm';
  return minute ? `${twelve}:${String(minute).padStart(2, '0')} ${suffix}` : `${twelve} ${suffix}`;
}

/** API slot labels are 24-hour "HH:mm"; show them on the 12-hour clock. */
export function slotLabel(label: string, lang: Language = 'en'): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(label);
  return match ? hourLabel(Number(match[1]), Number(match[2]), lang) : label;
}

export function hoursRange(openHour: number, closeHour: number, lang: Language = 'en'): string {
  if (openHour === 0 && closeHour === 24) return lang === 'bn' ? '২৪ ঘণ্টা খোলা' : 'Open 24 hours';
  return `${hourLabel(openHour, 0, lang)}–${hourLabel(closeHour, 0, lang)}`;
}

/** Dhaka wall-clock time of an instant, 12-hour. */
export function formatIsoTime(iso: string, lang: Language = 'en'): string {
  const d = toDhaka(new Date(iso));
  return hourLabel(d.getUTCHours(), d.getUTCMinutes(), lang);
}

export function formatIsoDate(iso: string, lang: Language = 'en'): string {
  return formatDateKey(dhakaDateKey(new Date(iso)), lang);
}

export function formatDateTime(iso: string, lang: Language = 'en'): string {
  return `${formatIsoDate(iso, lang)}, ${formatIsoTime(iso, lang)}`;
}

export function formatTimeRange(startIso: string, endIso: string, lang: Language = 'en'): string {
  return `${formatIsoTime(startIso, lang)}–${formatIsoTime(endIso, lang)}`;
}

/** "Tk 1,250" in English and "৳১,২৫০" in Bangla, from integer minor units (paisa). */
export function formatMoney(minor: number, currency = 'BDT', lang: Language = 'en'): string {
  const major = minor / 100;
  const digits = Number.isInteger(major) ? 0 : 2;
  const amount = formatNumber(major, lang, digits);
  if (currency === 'BDT') return lang === 'bn' ? `৳${amount}` : `Tk ${amount}`;
  return `${currency} ${amount}`;
}

export function formatCount(value: number, singular: string, plural = `${singular}s`): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

export function formatDistance(meters: number, lang: Language = 'en'): string {
  const bn = lang === 'bn';
  if (meters < 1000) {
    return `${localizeDigits(Math.round(meters / 10) * 10, lang)} ${bn ? 'মি' : 'm'}`;
  }
  return `${localizeDigits((meters / 1000).toFixed(1), lang)} ${bn ? 'কিমি' : 'km'}`;
}
