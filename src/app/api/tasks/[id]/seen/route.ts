import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

// Called by SeenTracker from the browser, not during the server render, so a
// prefetched task link does not count as a visit. updateMany with seenAt: null
// keeps the first visit and makes repeat calls free.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });

  const { id } = await params;
  await prisma.taskAssignee.updateMany({
    where: { taskId: id, userId: user.id, seenAt: null },
    data: { seenAt: new Date() },
  });

  return new NextResponse(null, { status: 204 });
}
