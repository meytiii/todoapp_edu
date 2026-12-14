"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Priority, TaskStatus, TaskType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { parseIsoDate } from "@/lib/jalali";
import { notify } from "@/lib/notify";
import { storeFiles, attachmentRows } from "@/lib/uploads";
import { taskCapabilities, validateAssignees } from "@/lib/rbac";
import { accessInclude } from "@/lib/tasks";
import type { ActionState } from "@/lib/types";

const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "COMPLETED"];

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function files(formData: FormData) {
  return formData.getAll("attachments").filter((item): item is File => item instanceof File);
}

function readPriority(value: string): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : "MEDIUM";
}

function readDueDate(value: string) {
  return value ? parseIsoDate(value) : null;
}

async function assignedPeople(ids: string[]) {
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, role: true, sectionId: true },
  });
}

async function notifyAssignees(taskId: string, title: string, ids: string[], actorId: string) {
  const people = await assignedPeople(ids);
  for (const person of people) {
    if (person.id === actorId) continue;
    await notify(prisma, {
      userIds: [person.id],
      type: person.role === "SECTION_HEAD" ? "COLLAB_INVITE" : "GROUP_ASSIGNED",
      title:
        person.role === "SECTION_HEAD"
          ? "دعوت به همکاری در کار گروهی"
          : "شما به یک کار گروهی اضافه شدید",
      body: title,
      taskId,
    });
  }
}

export async function createTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER" || !actor.departmentId) {
    return { error: "ایجاد کار برای مدیر سیستم مجاز نیست." };
  }

  const title = text(formData, "title");
  const description = text(formData, "description");
  const type: TaskType = text(formData, "type") === "GROUP" ? "GROUP" : "SOLO";
  const priority = readPriority(text(formData, "priority"));
  const dueRaw = text(formData, "dueDate");
  const dueDate = readDueDate(dueRaw);
  const requested = formData.getAll("assigneeIds").map(String).filter(Boolean);

  if (!title) return { error: "عنوان کار الزامی است." };
  if (!description) return { error: "شرح کار الزامی است." };
  if (dueRaw && !dueDate) return { error: "تاریخ مهلت معتبر نیست." };
  if (actor.role === "SPECIALIST" && type === "GROUP") {
    return { error: "کارشناس اجازه ایجاد کار گروهی ندارد." };
  }

  let assigneeIds: string[];
  if (type === "SOLO") {
    if (actor.role === "DEPARTMENT_HEAD") {
      if (requested.length > 1) return { error: "کار شخصی فقط یک مسئول دارد." };
      if (requested.length === 1) {
        const owner = await prisma.user.findUnique({ where: { id: requested[0] } });
        if (!owner || owner.departmentId !== actor.departmentId || !owner.isActive) {
          return { error: "کاربر انتخاب شده در این اداره فعال نیست." };
        }
        assigneeIds = [owner.id];
      } else {
        assigneeIds = [actor.id];
      }
    } else {
      assigneeIds = [actor.id];
    }
  } else {
    const validation = await validateAssignees(actor, requested, [], actor.id);
    if (!validation.ok) return { error: validation.error };
    assigneeIds = validation.ids;
  }

  const people = await assignedPeople(assigneeIds);
  let sectionId: string | null = null;
  if (type === "SOLO") {
    sectionId = people[0]?.sectionId ?? null;
  } else if (actor.role === "DEPARTMENT_HEAD") {
    const chosen = text(formData, "sectionId");
    if (chosen) {
      const section = await prisma.section.findUnique({ where: { id: chosen } });
      if (!section || section.departmentId !== actor.departmentId) {
        return { error: "بخش انتخاب شده معتبر نیست." };
      }
      sectionId = section.id;
    } else {
      sectionId = people[0]?.sectionId ?? null;
    }
  } else {
    sectionId = actor.sectionId ?? people[0]?.sectionId ?? null;
  }

  const stored = await storeFiles(files(formData));

  const task = await prisma.task.create({
    data: {
      title,
      description,
      type,
      priority,
      dueDate,
      departmentId: actor.departmentId,
      sectionId,
      creatorId: actor.id,
      assignees: { create: assigneeIds.map((userId) => ({ userId })) },
      attachments: { create: attachmentRows(stored, actor.id, {}) },
    },
  });

  if (type === "GROUP") await notifyAssignees(task.id, task.title, assigneeIds, actor.id);

  revalidatePath("/tasks");
  redirect(`/tasks/${task.id}`);
}

export async function updateTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const id = text(formData, "id");
  const existing = await prisma.task.findUnique({ where: { id }, include: accessInclude });
  if (!existing) return { error: "کار یافت نشد." };

  const caps = taskCapabilities(actor, existing);
  if (!caps.editDetails) return { error: "اجازه ویرایش این کار را ندارید." };

  const title = text(formData, "title");
  const description = text(formData, "description");
  const priority = readPriority(text(formData, "priority"));
  const dueRaw = text(formData, "dueDate");
  const dueDate = readDueDate(dueRaw);
  if (!title) return { error: "عنوان کار الزامی است." };
  if (!description) return { error: "شرح کار الزامی است." };
  if (dueRaw && !dueDate) return { error: "تاریخ مهلت معتبر نیست." };

  let assigneeIds = existing.assignees.map((a) => a.userId);
  if (caps.editAssignees) {
    const requested = formData.getAll("assigneeIds").map(String).filter(Boolean);
    const validation = await validateAssignees(
      actor,
      requested,
      assigneeIds,
      existing.type === "GROUP" ? existing.creatorId : undefined,
    );
    if (!validation.ok) return { error: validation.error };
    if (existing.type === "SOLO" && validation.ids.length > 1) {
      return { error: "کار شخصی فقط یک مسئول دارد." };
    }
    assigneeIds = validation.ids;
  }

  const stored = await storeFiles(files(formData));

  await prisma.task.update({
    where: { id },
    data: {
      title,
      description,
      priority,
      dueDate,
      assignees: {
        deleteMany: { userId: { notIn: assigneeIds } },
        create: assigneeIds
          .filter((userId) => !existing.assignees.some((a) => a.userId === userId))
          .map((userId) => ({ userId })),
      },
      attachments: { create: attachmentRows(stored, actor.id, {}) },
    },
  });

  const added = assigneeIds.filter((userId) => !existing.assignees.some((a) => a.userId === userId));
  if (existing.type === "GROUP" && added.length > 0) {
    await notifyAssignees(id, title, added, actor.id);
  }

  revalidatePath(`/tasks/${id}`);
  revalidatePath("/tasks");
  redirect(`/tasks/${id}`);
}

export async function updateAssigneesAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const id = text(formData, "id");
  const task = await prisma.task.findUnique({ where: { id }, include: accessInclude });
  if (!task) return { error: "کار یافت نشد." };

  const caps = taskCapabilities(actor, task);
  if (!caps.editAssignees) return { error: "اجازه تغییر اعضا را ندارید." };

  const current = task.assignees.map((a) => a.userId);
  const requested = formData.getAll("assigneeIds").map(String).filter(Boolean);
  const validation = await validateAssignees(
    actor,
    requested,
    current,
    task.type === "GROUP" ? task.creatorId : undefined,
  );
  if (!validation.ok) return { error: validation.error };
  if (task.type === "SOLO" && validation.ids.length > 1) {
    return { error: "کار شخصی فقط یک مسئول دارد." };
  }

  await prisma.task.update({
    where: { id },
    data: {
      assignees: {
        deleteMany: { userId: { notIn: validation.ids } },
        create: validation.ids
          .filter((userId) => !current.includes(userId))
          .map((userId) => ({ userId })),
      },
    },
  });

  const added = validation.ids.filter((userId) => !current.includes(userId));
  if (task.type === "GROUP" && added.length > 0) {
    await notifyAssignees(id, task.title, added, actor.id);
  }

  revalidatePath(`/tasks/${id}`);
  return { success: "اعضای کار به روز شد." };
}

export async function setTaskStatusAction(formData: FormData) {
  const actor = await requireUser();
  const id = text(formData, "id");
  const status = text(formData, "status") as TaskStatus;
  if (!STATUSES.includes(status)) return;

  const task = await prisma.task.findUnique({ where: { id }, include: accessInclude });
  if (!task) return;

  const caps = taskCapabilities(actor, task);
  if (!caps.complete) return;

  await prisma.task.update({
    where: { id },
    data: {
      status,
      completedAt: status === "COMPLETED" ? new Date() : null,
      completedById: status === "COMPLETED" ? actor.id : null,
    },
  });

  if (status === "COMPLETED" && task.type === "GROUP") {
    await notify(prisma, {
      userIds: [task.creatorId, ...task.assignees.map((a) => a.userId)],
      type: "TASK_COMPLETED",
      title: "کار گروهی انجام شد",
      body: task.title,
      taskId: id,
      exceptUserId: actor.id,
    });
  }

  revalidatePath(`/tasks/${id}`);
  revalidatePath("/tasks");
}
