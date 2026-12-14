import { jalaaliMonthLength as monthLength, toGregorian, toJalaali } from "jalaali-js";

// Everything date related in this app is Jalali and evaluated in Tehran time.
// Dates are stored as UTC midnight of the Gregorian equivalent (date-only).
const TZ = "Asia/Tehran";

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

// Persian week starts on Saturday.
export const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه شنبه", "چهارشنبه", "پنج شنبه", "جمعه"];

/** Thursday and Friday are the official weekend. */
export function isOffDay(weekdayIndex: number) {
  return weekdayIndex === 5 || weekdayIndex === 6;
}

export function toFa(value: string | number) {
  return String(value).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function toEn(value: string) {
  return value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export type JalaliParts = { jy: number; jm: number; jd: number };

export function jalaliParts(date: Date): JalaliParts {
  return toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** Gregorian date (UTC midnight) for a Jalali day. */
export function jalaliToDate(jy: number, jm: number, jd: number): Date {
  const g = toGregorian(jy, jm, jd);
  return new Date(Date.UTC(g.gy, g.gm - 1, g.gd));
}

/** Today's Jalali date in Tehran, as a UTC-midnight Date for day comparisons. */
export function today(): Date {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .split("-")
    .map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `۱۴۰۴/۰۹/۲۳` */
export function formatJalali(date: Date | null | undefined) {
  if (!date) return "بدون مهلت";
  const { jy, jm, jd } = jalaliParts(date);
  return toFa(`${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`);
}

/** `۲۳ آذر ۱۴۰۴` */
export function formatJalaliLong(date: Date | null | undefined) {
  if (!date) return "بدون مهلت";
  const { jy, jm, jd } = jalaliParts(date);
  return toFa(`${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`);
}

/** `۱۴۰۴/۰۹/۲۳ ساعت ۱۴:۰۵` — timestamps are absolute, converted to Tehran wall clock. */
export function formatJalaliDateTime(date: Date | null | undefined) {
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const { jy, jm, jd } = jalaliParts(
    new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")))),
  );
  return toFa(`${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")} ساعت ${get("hour")}:${get("minute")}`);
}

/** 0 = Saturday … 6 = Friday, for a UTC-midnight date. */
export function persianWeekday(date: Date) {
  return (date.getUTCDay() + 1) % 7;
}

export function jalaliMonthLength(jy: number, jm: number) {
  return monthLength(jy, jm);
}

/** 1 = Saturday … 7 = Friday, matching `WEEKDAYS`. */
export function jalaliWeekdayOfMonthStart(jy: number, jm: number) {
  return persianWeekday(jalaliToDate(jy, jm, 1));
}

export function isPastDay(date: Date, reference = today()) {
  return date.getTime() < reference.getTime();
}

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86_400_000);
}
