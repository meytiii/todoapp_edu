"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { notify, taskParticipantIds } from "@/lib/notify";
import { taskCapabilities } from "@/lib/rbac";
import { accessInclude } from "@/lib/tasks";
import { storeFiles, attachmentRows, UploadValidationError } from "@/lib/uploads";
import type { ActionState } from "@/lib/types";

export async function addWorkLogAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const taskId = String(formData.get("taskId") ?? "");
  const body = String(formData.get("body") ?? "").trim();

  if (!body) return { error: "متن گزارش اقدامات الزامی است." };
  if (body.length > 10_000) return { error: "متن گزارش نباید بیش از ۱۰۰۰۰ کاراکتر باشد." };

  const task = await prisma.task.findUnique({ where: { id: taskId }, include: accessInclude });
  if (!task) return { error: "کار یافت نشد." };
  if (!taskCapabilities(actor, task).addWorkLog) {
    return { error: "ثبت گزارش برای این کار مجاز نیست." };
  }

  let stored;
  try {
    stored = await storeFiles(
      formData.getAll("attachments").filter((item): item is File => item instanceof File),
    );
  } catch (error) {
    if (error instanceof UploadValidationError) return { error: error.message };
    throw error;
  }

  await prisma.workLog.create({
    data: {
      taskId,
      authorId: actor.id,
      body,
      attachments: { create: attachmentRows(stored, actor.id, {}) },
    },
  });

  await notify(prisma, {
    userIds: taskParticipantIds(task),
    type: "WORK_LOG",
    title: "گزارش اقدامات جدید ثبت شد",
    body: `${task.title} · توسط ${actor.fullName}`,
    taskId,
    exceptUserId: actor.id,
  });

  revalidatePath(`/tasks/${taskId}`);
  return { success: "گزارش اقدامات ثبت شد." };
}
