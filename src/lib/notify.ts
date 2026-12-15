import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendWebPushToUsers } from "@/lib/web-push";

type Db = Prisma.TransactionClient | typeof prisma;

/** Collects creator and all assignees of a task without duplicates. */
export function taskParticipantIds(task: {
  creatorId: string;
  assignees: { userId: string }[];
}): string[] {
  return [task.creatorId, ...task.assignees.map((a) => a.userId)];
}

/** Creates one notification per recipient and dispatches Web Push to subscribed browsers. */
export async function notify(
  db: Db,
  input: {
    userIds: string[];
    type: NotificationType;
    title: string;
    body: string;
    taskId?: string | null;
    exceptUserId?: string;
  },
) {
  const recipients = [...new Set(input.userIds)].filter(
    (id) => id && id !== input.exceptUserId,
  );
  if (recipients.length === 0) return;

  await db.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      taskId: input.taskId ?? null,
    })),
  });

  // Non-blocking: browser push failure (e.g., offline LAN) must never block task actions.
  void sendWebPushToUsers(recipients, {
    title: `برمک | ${input.title}`,
    body: input.body,
    url: input.taskId ? `/tasks/${input.taskId}` : "/notifications",
    tag: input.taskId ? `task-${input.taskId}-${input.type}` : input.type,
  }).catch(() => {});
}

export async function unreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}
