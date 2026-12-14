import type { Recurrence } from "@prisma/client";
import { JALALI_MONTHS, WEEKDAYS, jalaliParts, toFa } from "@/lib/jalali";

export const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: "DAILY", label: "روزانه (شنبه تا چهارشنبه)" },
  { value: "WEEKLY", label: "هفتگی" },
  { value: "MONTHLY", label: "ماهانه" },
  { value: "YEARLY", label: "سالانه" },
];

export function recurrenceLabel(schedule: {
  recurrence: Recurrence;
  weekdays: number[];
  dayOfMonth: number | null;
  startDate: Date;
}): string {
  switch (schedule.recurrence) {
    case "DAILY":
      return "روزانه، شنبه تا چهارشنبه";
    case "WEEKLY":
      return `هفتگی: ${schedule.weekdays
        .slice()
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
