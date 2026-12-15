import "server-only";

type Bucket = { count: number; resetAt: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 20;

const globalRate = globalThis as unknown as {
  loginBuckets?: Map<string, Bucket>;
};
const buckets = (globalRate.loginBuckets ??= new Map<string, Bucket>());

function cleanupExpired(now: number) {
  if (buckets.size < 500) return;
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

function isBlocked(key: string, max: number, now: number): number | null {
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) return null;
  if (entry.count >= max) return Math.ceil((entry.resetAt - now) / 60_000);
  return null;
}

function increment(key: string, now: number) {
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function checkLoginRateLimit(ip: string, personnelCode: string): number | null {
  const now = Date.now();
  cleanupExpired(now);
  const ipWait = isBlocked(`ip:${ip}`, MAX_PER_IP, now);
  const acctWait = isBlocked(`acct:${ip}:${personnelCode}`, MAX_PER_ACCOUNT, now);
  if (ipWait && acctWait) return Math.max(ipWait, acctWait);
  return ipWait ?? acctWait;
}

export function recordLoginFailure(ip: string, personnelCode: string) {
  const now = Date.now();
  cleanupExpired(now);
  increment(`ip:${ip}`, now);
  increment(`acct:${ip}:${personnelCode}`, now);
}

export function clearLoginFailures(ip: string, personnelCode: string) {
  buckets.delete(`acct:${ip}:${personnelCode}`);
}
