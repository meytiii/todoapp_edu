import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

/** Creates one notification per recipient. Never throws for an empty list. */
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
}

export async function unreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}
