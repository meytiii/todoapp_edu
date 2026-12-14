import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { taskCapabilities } from "@/lib/rbac";
import { accessInclude } from "@/lib/tasks";
import { workLogLock } from "@/lib/worklog";

// Work log mutations are route handlers so the 1 hour lock answers with a real
// 403 Forbidden, exactly as specified.

async function loadLog(id: string) {
  return prisma.workLog.findUnique({
    where: { id },
    include: { task: { include: accessInclude } },
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });

  const { id } = await params;
  const log = await loadLog(id);
  if (!log) return NextResponse.json({ error: "گزارش یافت نشد." }, { status: 404 });
  if (log.authorId !== user.id) {
    return NextResponse.json({ error: "فقط نویسنده گزارش می تواند آن را ویرایش کند." }, { status: 403 });
  }
  if (!taskCapabilities(user, log.task).view) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  if (workLogLock(log.createdAt).locked) {
    return NextResponse.json(
      { error: "بازه ویرایش یک ساعته این گزارش تمام شده و قفل شده است." },
      { status: 403 },
    );
  }

  const payload = (await request.json().catch(() => null)) as { body?: string } | null;
  const body = payload?.body?.trim();
  if (!body) return NextResponse.json({ error: "متن گزارش الزامی است." }, { status: 400 });

  const updated = await prisma.workLog.update({
    where: { id },
    data: { body },
    select: { id: true, body: true, updatedAt: true },
  });
  return NextResponse.json({ ok: true, workLog: updated });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });

  const { id } = await params;
  const log = await loadLog(id);
  if (!log) return NextResponse.json({ error: "گزارش یافت نشد." }, { status: 404 });
  if (log.authorId !== user.id) {
    return NextResponse.json({ error: "فقط نویسنده گزارش می تواند آن را حذف کند." }, { status: 403 });
  }
  if (!taskCapabilities(user, log.task).view) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  if (workLogLock(log.createdAt).locked) {
    return NextResponse.json(
      { error: "بازه ویرایش یک ساعته این گزارش تمام شده و قفل شده است." },
      { status: 403 },
    );
  }

  await prisma.workLog.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
