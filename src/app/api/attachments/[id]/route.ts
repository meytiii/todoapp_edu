import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { taskCapabilities } from "@/lib/rbac";
import { accessInclude } from "@/lib/tasks";
import { uploadDir } from "@/lib/uploads";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });

  const { id } = await params;
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    include: {
      task: { include: accessInclude },
      workLog: { include: { task: { include: accessInclude } } },
    },
  });
  if (!attachment) return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });

  const parentTask = attachment.task ?? attachment.workLog?.task;
  if (!parentTask || !taskCapabilities(user, parentTask).view) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  // storedName is a server generated UUID, but never trust it as a path.
  if (!/^[a-f0-9-]{36}(\.[a-z0-9]{1,10})?$/.test(attachment.storedName)) {
    return NextResponse.json({ error: "نام فایل نامعتبر است." }, { status: 400 });
  }
  const filePath = path.join(uploadDir(), attachment.storedName);
  if (path.dirname(filePath) !== uploadDir()) {
    return NextResponse.json({ error: "مسیر فایل نامعتبر است." }, { status: 400 });
  }

  try {
    const file = await readFile(filePath);
    const safeDownloadName = attachment.originalName.replace(/[\u0000-\u001f\u007f"\\/;]/g, "_");
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(attachment.size),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeDownloadName)}`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "فایل روی سرور موجود نیست." }, { status: 404 });
  }
}
