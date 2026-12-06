import { describe, expect, it } from 'vitest';
import {
  formatDateKey,
  formatDateTime,
  formatDistance,
  formatIsoTime,
  formatLongDateKey,
  formatMoney,
  formatNumber,
  formatTimeRange,
  hourLabel,
  hoursRange,
  localizeDigits,
  relativeDateLabel,
  slotLabel,
  toBanglaDigits,
} from './format';

describe('Bangla digits', () => {
  it('maps every ASCII digit', () => {
    expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
    expect(toBanglaDigits(2026)).toBe('২০২৬');
    expect(toBanglaDigits('01320-169999')).toBe('০১৩২০-১৬৯৯৯৯');
  });

  it('only converts when Bangla is active', () => {
    expect(localizeDigits(999, 'en')).toBe('999');
    expect(localizeDigits(999, 'bn')).toBe('৯৯৯');
    expect(localizeDigits('99+')).toBe('99+');
  });
});

describe('formatNumber', () => {
  it('groups by thousands in English', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
    expect(formatNumber(999)).toBe('999');
  });

  it('uses South Asian grouping and Bangla digits in Bangla', () => {
    expect(formatNumber(1200, 'bn')).toBe('১,২০০');
    expect(formatNumber(1234567, 'bn')).toBe('১২,৩৪,৫৬৭');
    expect(formatNumber(100000, 'bn')).toBe('১,০০,০০০');
    expect(formatNumber(-4500, 'bn')).toBe('-৪,৫০০');
    expect(formatNumber(12.5, 'bn', 2)).toBe('১২.৫০');
  });
});

describe('formatMoney', () => {
  it('keeps the English format unchanged', () => {
    expect(formatMoney(120000)).toBe('Tk 1,200');
    expect(formatMoney(125050)).toBe('Tk 1,250.50');
    expect(formatMoney(5000, 'USD')).toBe('USD 50');
  });

  it('writes taka with the ৳ sign and Bangla digits in Bangla', () => {
    expect(formatMoney(120000, 'BDT', 'bn')).toBe('৳১,২০০');
    expect(formatMoney(12345600, 'BDT', 'bn')).toBe('৳১,২৩,৪৫৬');
    expect(formatMoney(125050, 'BDT', 'bn')).toBe('৳১,২৫০.৫০');
    expect(formatMoney(0, 'BDT', 'bn')).toBe('৳০');
    expect(formatMoney(5000, 'USD', 'bn')).toBe('USD ৫০');
  });
});

describe('dates in Asia/Dhaka', () => {
  it('formats date keys in both languages', () => {
    expect(formatDateKey('2026-11-21')).toBe('Sat 21 Nov');
    expect(formatDateKey('2026-11-21', 'bn')).toBe('শনি, ২১ নভেম্বর');
    expect(formatLongDateKey('2026-11-21')).toBe('Saturday 21 November');
    expect(formatLongDateKey('2026-11-21', 'bn')).toBe('শনিবার, ২১ নভেম্বর');
  });

  it('labels today, tomorrow and yesterday', () => {
    expect(relativeDateLabel('2026-12-06', '2026-12-06', 'bn')).toBe('আজ');
    expect(relativeDateLabel('2026-12-07', '2026-12-06', 'bn')).toBe('আগামীকাল');
    expect(relativeDateLabel('2026-12-05', '2026-12-06', 'bn')).toBe('গতকাল');
    expect(relativeDateLabel('2026-12-07', '2026-12-06')).toBe('Tomorrow');
    expect(relativeDateLabel('2026-12-10', '2026-12-06', 'bn')).toBe('বৃহস্পতি, ১০ ডিসেম্বর');
  });

  it('converts a UTC instant to Dhaka wall-clock time', () => {
    // 2026-12-05T20:30Z is 02:30 on 6 December in Dhaka (UTC+6).
    const iso = '2026-12-05T20:30:00.000Z';
    expect(formatIsoTime(iso)).toBe('2:30 am');
    expect(formatIsoTime(iso, 'bn')).toBe('রাত ২:৩০');
    expect(formatDateTime(iso)).toBe('Sun 6 Dec, 2:30 am');
    expect(formatDateTime(iso, 'bn')).toBe('রবি, ৬ ডিসেম্বর, রাত ২:৩০');
  });

  it('formats time ranges and slot labels', () => {
    expect(formatTimeRange('2026-12-06T03:00:00.000Z', '2026-12-06T05:00:00.000Z')).toBe(
      '9 am–11 am',
    );
    expect(formatTimeRange('2026-12-06T03:00:00.000Z', '2026-12-06T05:00:00.000Z', 'bn')).toBe(
      'সকাল ৯টা–সকাল ১১টা',
    );
    expect(slotLabel('14:00')).toBe('2 pm');
    expect(slotLabel('14:00', 'bn')).toBe('দুপুর ২টা');
    expect(slotLabel('later', 'bn')).toBe('later');
  });
});

describe('hours', () => {
  it('names the part of the day in Bangla', () => {
    expect(hourLabel(5, 0, 'bn')).toBe('ভোর ৫টা');
    expect(hourLabel(9, 30, 'bn')).toBe('সকাল ৯:৩০');
    expect(hourLabel(16, 0, 'bn')).toBe('বিকাল ৪টা');
    expect(hourLabel(19, 0, 'bn')).toBe('সন্ধ্যা ৭টা');
    expect(hourLabel(0, 0, 'bn')).toBe('রাত ১২টা');
    expect(hourLabel(24)).toBe('12 am');
  });

  it('formats opening hours', () => {
    expect(hoursRange(6, 19)).toBe('6 am–7 pm');
    expect(hoursRange(6, 19, 'bn')).toBe('সকাল ৬টা–সন্ধ্যা ৭টা');
    expect(hoursRange(0, 24, 'bn')).toBe('২৪ ঘণ্টা খোলা');
  });
});

describe('formatDistance', () => {
  it('uses Bangla digits and units in Bangla', () => {
    expect(formatDistance(204)).toBe('200 m');
    expect(formatDistance(204, 'bn')).toBe('২০০ মি');
    expect(formatDistance(1530, 'bn')).toBe('১.৫ কিমি');
  });
});
