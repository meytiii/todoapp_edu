"use server";

import { revalidatePath } from "next/cache";
import type { Priority, Recurrence, TaskType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { parseIsoDate, addDays } from "@/lib/jalali";
import { validateAssignees } from "@/lib/rbac";
import { serializeWeekdays } from "@/lib/schedules-shared";
import type { ActionState } from "@/lib/types";

const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const RECURRENCES: Recurrence[] = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function createScheduleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER" || !actor.departmentId) {
    return { error: "ایجاد زمان بندی برای مدیر سیستم مجاز نیست." };
  }

  const title = text(formData, "title");
  const description = text(formData, "description");
  const type: TaskType = text(formData, "type") === "GROUP" ? "GROUP" : "SOLO";
  const priorityRaw = text(formData, "priority");
  const priority = PRIORITIES.includes(priorityRaw as Priority) ? (priorityRaw as Priority) : "MEDIUM";
  const recurrenceRaw = text(formData, "recurrence");
  const recurrence = RECURRENCES.includes(recurrenceRaw as Recurrence)
    ? (recurrenceRaw as Recurrence)
    : null;
  const startDate = parseIsoDate(text(formData, "startDate"));
  const weekdays = formData
    .getAll("weekdays")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value >= 1 && value <= 7);
  const dayOfMonthRaw = Number(text(formData, "dayOfMonth"));

  if (!title) return { error: "عنوان زمان بندی الزامی است." };
  if (title.length > 200) return { error: "عنوان زمان بندی نباید بیش از ۲۰۰ کاراکتر باشد." };
  if (!description) return { error: "شرح کار الزامی است." };
  if (description.length > 10_000) return { error: "شرح کار نباید بیش از ۱۰۰۰۰ کاراکتر باشد." };
  if (!recurrence) return { error: "دوره تکرار را انتخاب کنید." };
  if (!startDate) return { error: "تاریخ شروع الزامی است." };
  if (actor.role === "SPECIALIST" && type === "GROUP") {
    return { error: "کارشناس اجازه ایجاد کار گروهی ندارد." };
  }
  if (recurrence === "WEEKLY" && weekdays.length === 0) {
    return { error: "برای تکرار هفتگی حداقل یک روز را انتخاب کنید." };
  }
  if (recurrence === "MONTHLY" && !(dayOfMonthRaw >= 1 && dayOfMonthRaw <= 30)) {
    return { error: "روز ماه باید بین ۱ تا ۳۰ باشد." };
  }

  let assigneeIds: string[];
  if (type === "SOLO") {
    assigneeIds = [actor.id];
  } else {
    const requested = formData.getAll("assigneeIds").map(String).filter(Boolean);
    const validation = await validateAssignees(actor, requested, [], actor.id);
    if (!validation.ok) return { error: validation.error };
    assigneeIds = validation.ids;
  }

  let sectionId = actor.sectionId;
  if (type === "GROUP" && actor.role === "DEPARTMENT_HEAD") {
    const chosen = text(formData, "sectionId");
    if (chosen) {
      const section = await prisma.section.findUnique({ where: { id: chosen } });
      if (!section || section.departmentId !== actor.departmentId) {
        return { error: "بخش انتخاب شده معتبر نیست." };
      }
      sectionId = section.id;
    }
  }

  await prisma.taskSchedule.create({
    data: {
      title,
      description,
      type,
      priority,
      recurrence,
      weekdays: serializeWeekdays(recurrence === "WEEKLY" ? weekdays : []),
      dayOfMonth: recurrence === "MONTHLY" ? dayOfMonthRaw : null,
      startDate,
      // One day before the start so the first occurrence itself is generated.
      lastRunAt: addDays(startDate, -1),
      departmentId: actor.departmentId,
      sectionId,
      creatorId: actor.id,
      assignees: { create: assigneeIds.map((userId) => ({ userId })) },
    },
  });

  revalidatePath("/schedules");
  return { success: "زمان بندی ثبت شد. نمونه های کار به صورت خودکار ساخته می شوند." };
}

export async function toggleScheduleAction(formData: FormData) {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER" || !actor.departmentId) return;
  const id = String(formData.get("id") ?? "");
  const schedule = await prisma.taskSchedule.findUnique({ where: { id } });
  if (!schedule || schedule.departmentId !== actor.departmentId) return;
  if (actor.role !== "DEPARTMENT_HEAD" && schedule.creatorId !== actor.id) return;

  await prisma.taskSchedule.update({
    where: { id },
    data: { isActive: !schedule.isActive },
  });
  revalidatePath("/schedules");
}
