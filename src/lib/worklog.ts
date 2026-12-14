export const WORKLOG_EDIT_WINDOW_MS = 60 * 60 * 1000;

/**
 * The window is always measured from the immutable `createdAt`; editing a log
 * updates `updatedAt` but never extends the lock.
 */
export function workLogLock(createdAt: Date, now: number = Date.now()) {
  const remainingMs = WORKLOG_EDIT_WINDOW_MS - (now - createdAt.getTime());
  return {
    locked: remainingMs <= 0,
    remainingMs: Math.max(0, remainingMs),
    remainingMinutes: Math.max(0, Math.ceil(remainingMs / 60_000)),
  };
}
