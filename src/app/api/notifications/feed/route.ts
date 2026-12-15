import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { runSchedulerSafely } from "@/lib/runner";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نامعتبر است." }, { status: 401 });

  await runSchedulerSafely();

  const [unreadCount, latestUnread] = await Promise.all([
    prisma.notification.count({
      where: { userId: user.id, isRead: false },
    }),
    prisma.notification.findMany({
      where: { userId: user.id, isRead: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        taskId: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({ unreadCount, latestUnread });
}
