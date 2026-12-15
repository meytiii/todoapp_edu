// Self-check for the date and locking rules that the database alone cannot prove.
// Run with: npm run self-check
import assert from "node:assert/strict";
import { addDays, formatJalali, isOffDay, isoDate, jalaliToDate, persianWeekday, today } from "../src/lib/jalali";
import { occurrencesBetween } from "../src/lib/schedule";
import { workLogLock } from "../src/lib/worklog";
import { normalizePersian } from "../src/lib/search";

// 2026-12-14 is a Monday (Gregorian); in the Jalali calendar it is 1405/09/23.
const monday = new Date(Date.UTC(2026, 11, 14));
assert.equal(persianWeekday(monday), 2, "Monday is the third day of a Saturday-first week");
assert.equal(formatJalali(monday), "۱۴۰۵/۰۹/۲۳");
assert.equal(isoDate(jalaliToDate(1405, 9, 23)), "2026-12-14");
assert.equal(isOffDay(5), true, "Thursday is an off day");
assert.equal(isOffDay(6), true, "Friday is an off day");
assert.equal(isOffDay(0), false, "Saturday is a working day");

// Daily recurrence skips Thursday and Friday.
const start = new Date(Date.UTC(2026, 11, 12)); // Saturday 2026-12-12
const daily = occurrencesBetween(
  { recurrence: "DAILY", weekdays: [], dayOfMonth: null, startDate: start },
  addDays(start, -1),
  addDays(start, 6),
);
assert.deepEqual(
  daily.map(isoDate),
  ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"],
  "daily runs Saturday to Wednesday only",
);

// Weekly on Saturday and Monday.
const weekly = occurrencesBetween(
  { recurrence: "WEEKLY", weekdays: [1, 3], dayOfMonth: null, startDate: start },
  addDays(start, -1),
  addDays(start, 7),
);
assert.deepEqual(weekly.map(isoDate), ["2026-12-12", "2026-12-14", "2026-12-19"]);

// The first occurrence is never generated twice: lastRunAt is the day itself.
assert.equal(
  occurrencesBetween(
    { recurrence: "DAILY", weekdays: [], dayOfMonth: null, startDate: start },
    start,
    start,
  ).length,
  0,
);

// Work log lock: 59 minutes open, exactly 60 minutes locked, editing never extends it.
const created = new Date(Date.UTC(2026, 0, 1, 10, 0, 0));
assert.equal(workLogLock(created, created.getTime() + 59 * 60_000).locked, false);
assert.equal(workLogLock(created, created.getTime() + 60 * 60_000).locked, true);
assert.equal(workLogLock(created, created.getTime() + 61 * 60_000).locked, true);

// Persian search: a query typed with an Arabic keyboard still finds Persian text.
assert.equal(normalizePersian("كارها"), "کارها", "Arabic kaf and yeh fold to Persian");
assert.equal(normalizePersian("دريافت"), "دریافت");
assert.equal(normalizePersian("کار"), "کار", "Persian input is left alone");
assert.equal(normalizePersian("گزارشها"), "گزارشها", "ZWNJ survives for now");

assert.ok(today() instanceof Date);
console.log("self-check ok");
