import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { addDays, formatJalali, isOffDay, isoDate, jalaliToDate, persianWeekday, today } from "../src/lib/jalali";
import { occurrencesBetween } from "../src/lib/schedule";
import { validateNewPassword } from "../src/lib/password-policy";
import { buildVapidAuthHeader, encryptWebPushPayload } from "../src/lib/web-push-crypto";
import { workLogLock } from "../src/lib/worklog";
import { normalizePersian } from "../src/lib/search";

const monday = new Date(Date.UTC(2026, 11, 14));
assert.equal(persianWeekday(monday), 2, "Monday is the third day of a Saturday-first week");
assert.equal(formatJalali(monday), "۱۴۰۵/۰۹/۲۳");
assert.equal(isoDate(jalaliToDate(1405, 9, 23)), "2026-12-14");
assert.equal(isOffDay(5), true, "Thursday is an off day");
assert.equal(isOffDay(6), true, "Friday is an off day");
assert.equal(isOffDay(0), false, "Saturday is a working day");

const start = new Date(Date.UTC(2026, 11, 12));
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

const weekly = occurrencesBetween(
  { recurrence: "WEEKLY", weekdays: [1, 3], dayOfMonth: null, startDate: start },
  addDays(start, -1),
  addDays(start, 7),
);
assert.deepEqual(weekly.map(isoDate), ["2026-12-12", "2026-12-14", "2026-12-19"]);

assert.equal(
  occurrencesBetween(
    { recurrence: "DAILY", weekdays: [], dayOfMonth: null, startDate: start },
    start,
    start,
  ).length,
  0,
);

const created = new Date(Date.UTC(2026, 0, 1, 10, 0, 0));
assert.equal(workLogLock(created, created.getTime() + 59 * 60_000).locked, false);
assert.equal(workLogLock(created, created.getTime() + 60 * 60_000).locked, true);
assert.equal(workLogLock(created, created.getTime() + 61 * 60_000).locked, true);

assert.equal(normalizePersian("كارها"), "کارها", "Arabic kaf and yeh fold to Persian");
assert.equal(normalizePersian("دريافت"), "دریافت");
assert.equal(normalizePersian("کار"), "کار", "Persian input is left alone");
assert.equal(normalizePersian("گزارشها"), "گزارشها", "ZWNJ survives for now");

assert.ok(today() instanceof Date);

// Web Push RFC 8291 encryption + RFC 8292 VAPID ES256 header smoke check.
const uaKeys = generateKeyPairSync("ec", { namedCurve: "P-256" });
const uaJwk = uaKeys.publicKey.export({ format: "jwk" }) as { x: string; y: string };
const uaPub = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(uaJwk.x, "base64url"),
  Buffer.from(uaJwk.y, "base64url"),
]).toString("base64url");
const encrypted = encryptWebPushPayload(
  JSON.stringify({ title: "برمک", body: "آزمایش" }),
  uaPub,
  randomBytes(16).toString("base64url"),
);
assert.ok(encrypted.length > 86, "aes128gcm header (86 bytes) + ciphertext");
const vapidKeys = generateKeyPairSync("ec", { namedCurve: "P-256" });
const vapidPriv = vapidKeys.privateKey.export({ format: "pem", type: "pkcs8" }).toString();
const vapidHeader = buildVapidAuthHeader("https://fcm.googleapis.com/fcm/send/abc", uaPub, vapidPriv);
assert.ok(vapidHeader.startsWith("vapid t=") && vapidHeader.includes(", k="));

// Password policy checks (ASVS 6.2.1 / 6.2.4).
assert.ok(validateNewPassword("short", "1001") !== null, "rejects < 8 chars");
assert.ok(validateNewPassword("12345678", "1001") !== null, "rejects common passwords");
assert.ok(validateNewPassword("90000100", "90000100") !== null, "rejects personnelCode match");
assert.equal(validateNewPassword("Barmak!9405", "1001"), null, "accepts strong password");

console.log("self-check ok");
