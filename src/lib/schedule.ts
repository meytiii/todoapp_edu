import type { Recurrence } from "@prisma/client";
import {
  addDays,
  isOffDay,
  jalaliMonthLength,
  jalaliParts,
  persianWeekday,
  today,
} from "@/lib/jalali";

export type ScheduleRule = {
  recurrence: Recurrence;
  weekdays: number[];
  dayOfMonth: number | null;
  startDate: Date;
};

/** Hard cap on catch-up after long downtime, so a stale schedule cannot flood the database. */
const MAX_CATCH_UP_DAYS = 400;

function matches(rule: ScheduleRule, date: Date) {
  const weekday = persianWeekday(date); // 0 = Saturday
  const { jm, jd } = jalaliParts(date);

  switch (rule.recurrence) {
    case "DAILY":
      // "Daily on working days": Thursday and Friday are skipped.
      return !isOffDay(weekday);
    case "WEEKLY":
      return rule.weekdays.includes(weekday + 1);
    case "MONTHLY": {
      const day = rule.dayOfMonth ?? 1;
      const length = jalaliMonthLength(jalaliParts(date).jy, jm);
      return jd === Math.min(day, length);
    }
    case "YEARLY": {
      const start = jalaliParts(rule.startDate);
      const length = jalaliMonthLength(jalaliParts(date).jy, start.jm);
      return jm === start.jm && jd === Math.min(start.jd, length);
    }
  }
}

/** Occurrence days strictly after `fromExclusive` and up to and including `toInclusive` (both date-only). */
export function occurrencesBetween(
  rule: ScheduleRule,
  fromExclusive: Date,
  toInclusive: Date,
): Date[] {
  const start = rule.startDate;
  let cursor = fromExclusive.getTime() < start.getTime() ? start : addDays(fromExclusive, 1);
  const earliest = addDays(toInclusive, -MAX_CATCH_UP_DAYS);
  if (cursor.getTime() < earliest.getTime()) cursor = earliest;

  const result: Date[] = [];
  for (let date = cursor; date.getTime() <= toInclusive.getTime(); date = addDays(date, 1)) {
    if (matches(rule, date)) result.push(date);
  }
  return result;
}

/** Today's date in Tehran, exposed for the runner. */
export function runnerToday() {
  return today();
}
