import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { occurrencesBetween } from "@/lib/schedule";
import { parseWeekdays } from "@/lib/schedules-shared";
import { addDays, today } from "@/lib/jalali";
import { notify, taskParticipantIds } from "@/lib/notify";

const RUN_INTERVAL_MS = 5 * 60 * 1000;
const ON_DEMAND_THROTTLE_MS = 60 * 1000;

/**
 * Generates task instances for every active schedule and raises the overdue
 * notifications. Idempotent: instances are unique on (scheduleId, occurrenceDate),
 * so a service restart or a double run never duplicates a task.
 */
export async function runScheduler() {
  const now = today();
  const schedules = await prisma.taskSchedule.findMany({
    where: { isActive: true },
    include: { assignees: true },
  });

  for (const schedule of schedules) {
    const from = schedule.lastRunAt ?? schedule.startDate;
    const dates = occurrencesBetween(
      {
        recurrence: schedule.recurrence,
        weekdays: parseWeekdays(schedule.weekdays),
        dayOfMonth: schedule.dayOfMonth,
        startDate: schedule.startDate,
      },
      from,
      now,
    );

    for (const date of dates) {
      try {
        const task = await prisma.task.create({
          data: {
            title: schedule.title,
            description: schedule.description,
            type: schedule.type,
            priority: schedule.priority,
            dueDate: date,
            departmentId: schedule.departmentId,
            sectionId: schedule.sectionId,
            creatorId: schedule.creatorId,
            scheduleId: schedule.id,
            occurrenceDate: date,
            assignees: {
              create: schedule.assignees.map((a) => ({ userId: a.userId })),
            },
          },
        });
        await notify(prisma, {
          userIds: schedule.assignees.map((a) => a.userId),
          type: "GROUP_ASSIGNED",
          title: "کار زمان بندی شده ایجاد شد",
          body: task.title,
          taskId: task.id,
          exceptUserId: schedule.type === "GROUP" ? schedule.creatorId : undefined,
        });
      } catch (error) {
        // P2002 = this occurrence already exists (another process or an earlier run).
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
          throw error;
        }
      }
    }

    await prisma.taskSchedule.update({
      where: { id: schedule.id },
      data: { lastRunAt: now },
    });
  }

  await notifyDeadlineTasks(now);
}

async function notifyDeadlineTasks(now: Date) {
  const tomorrow = addDays(now, 1);

  const dueSoon = await prisma.task.findMany({
    where: {
      status: { not: "COMPLETED" },
      dueDate: { gte: now, lte: tomorrow },
      dueSoonNotifiedAt: null,
    },
    include: { assignees: true },
  });

  for (const task of dueSoon) {
    const isToday = task.dueDate && task.dueDate.getTime() === now.getTime();
    await notify(prisma, {
      userIds: taskParticipantIds(task),
      type: "TASK_DUE_SOON",
      title: isToday ? "مهلت انجام کار امروز است" : "مهلت انجام کار نزدیک است (فردا)",
      body: task.title,
      taskId: task.id,
    });
    await prisma.task.update({
      where: { id: task.id },
      data: { dueSoonNotifiedAt: new Date() },
    });
  }

  const overdue = await prisma.task.findMany({
    where: {
      status: { not: "COMPLETED" },
      dueDate: { lt: now },
      overdueNotifiedAt: null,
    },
    include: { assignees: true },
  });

  for (const task of overdue) {
    await notify(prisma, {
      userIds: taskParticipantIds(task),
      type: "TASK_OVERDUE",
      title: task.type === "GROUP" ? "مهلت کار گروهی گذشته است" : "مهلت انجام کار گذشته است",
      body: task.title,
      taskId: task.id,
    });
    await prisma.task.update({
      where: { id: task.id },
      data: { overdueNotifiedAt: new Date() },
    });
  }
}

let lastOnDemandRun = 0;

/** Cheap safety net for the dashboard: runs at most once a minute per process. */
export async function runSchedulerSafely() {
  if (Date.now() - lastOnDemandRun < ON_DEMAND_THROTTLE_MS) return;
  lastOnDemandRun = Date.now();
  try {
    await runScheduler();
  } catch (error) {
    console.error("[scheduler] run failed", error);
  }
}

const globalScheduler = globalThis as unknown as { schedulerStarted?: boolean };

/** Started once per process from instrumentation.ts. */
export function startScheduler() {
  if (process.env.RUN_SCHEDULER === "false" || globalScheduler.schedulerStarted) return;
  globalScheduler.schedulerStarted = true;

  const tick = () => {
    runScheduler().catch((error) => console.error("[scheduler] run failed", error));
  };
  tick();
  const timer = setInterval(tick, RUN_INTERVAL_MS);
  timer.unref?.();
}
