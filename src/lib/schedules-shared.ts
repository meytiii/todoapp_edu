import type { Recurrence } from "@prisma/client";
import { JALALI_MONTHS, WEEKDAYS, jalaliParts, toFa } from "@/lib/jalali";

export const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: "DAILY", label: "روزانه (شنبه تا چهارشنبه)" },
  { value: "WEEKLY", label: "هفتگی" },
  { value: "MONTHLY", label: "ماهانه" },
  { value: "YEARLY", label: "سالانه" },
];

/** Parses SQLite JSON weekday array (1..7) safely, returning sorted valid weekday numbers. */
export function parseWeekdays(raw: string | number[]): number[] {
  let values: unknown = raw;
  if (typeof raw === "string") {
    try {
      values = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(values)) return [];
  return values.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= 7);
}

/** Serializes weekday numbers (1..7) into a JSON string for SQLite storage. */
export function serializeWeekdays(weekdays: number[]): string {
  return JSON.stringify(
    weekdays.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7),
  );
}

export function recurrenceLabel(schedule: {
  recurrence: Recurrence;
  weekdays: string | number[];
  dayOfMonth: number | null;
  startDate: Date;
}): string {
  switch (schedule.recurrence) {
    case "DAILY":
      return "روزانه، شنبه تا چهارشنبه";
    case "WEEKLY":
      return `هفتگی: ${parseWeekdays(schedule.weekdays)
        .sort((a, b) => a - b)
        .map((day) => WEEKDAYS[day - 1])
        .join("، ")}`;
    case "MONTHLY":
      return `ماهانه، روز ${toFa(schedule.dayOfMonth ?? 1)}`;
    case "YEARLY": {
      const { jm, jd } = jalaliParts(schedule.startDate);
      return `سالانه، ${toFa(jd)} ${JALALI_MONTHS[jm - 1]}`;
    }
  }
}
