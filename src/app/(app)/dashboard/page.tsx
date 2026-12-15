import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleTasksWhere } from "@/lib/rbac";
import { isOverdue, taskInclude } from "@/lib/tasks";
import { today } from "@/lib/jalali";
import { TaskCard } from "@/components/task-card";
import { EmptyState, PageHeader, Stat, btn } from "@/components/ui";

export const metadata = { title: "داشبورد" };

export default async function DashboardPage() {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER") redirect("/admin/users");

  const visible = visibleTasksWhere(actor);
  const overdueWhere = { type: "GROUP" as const, status: { not: "COMPLETED" as const }, dueDate: { lt: today() } };

  const [openCount, inProgressCount, completedCount, overdueCount, upcoming, overdueTasks, sectionSolo] =
    await Promise.all([
      prisma.task.count({ where: { AND: [visible, { status: "TODO" }] } }),
      prisma.task.count({ where: { AND: [visible, { status: "IN_PROGRESS" }] } }),
      prisma.task.count({ where: { AND: [visible, { status: "COMPLETED" }] } }),
      prisma.task.count({ where: { AND: [visible, overdueWhere] } }),
      prisma.task.findMany({
        where: { AND: [visible, { status: { not: "COMPLETED" } }] },
        include: taskInclude,
        orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
        take: 6,
      }),
      prisma.task.findMany({
        where: { AND: [visible, overdueWhere] },
        include: taskInclude,
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
      actor.role === "SECTION_HEAD" && actor.sectionId
        ? prisma.task.count({
            where: {
              type: "SOLO",
              status: { not: "COMPLETED" },
              creator: { role: "SPECIALIST", sectionId: actor.sectionId },
            },
          })
        : Promise.resolve(0),
    ]);

  const title =
    actor.role === "DEPARTMENT_HEAD"
      ? "داشبورد واحد"
      : actor.role === "SECTION_HEAD"
        ? "داشبورد بخش"
        : "داشبورد من";

  return (
    <div>
      <PageHeader
        title={title}
        description={`${actor.fullName} · ${actor.departmentName ?? ""}${actor.sectionName ? ` · ${actor.sectionName}` : ""}`}
        bannerSrc="/images/dashboard.webp"
        actions={
          <Link href="/tasks/new" className={btn.primary}>
            ثبت کار جدید
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="انجام نشده" value={openCount} />
        <Stat label="در حال انجام" value={inProgressCount} />
        <Stat label="انجام شده" value={completedCount} />
        <Stat label="کار گروهی عقب افتاده" value={overdueCount} />
      </div>

      {actor.role === "SECTION_HEAD" ? (
        <div className="mt-3 rounded-[8px] border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text">
              کارهای شخصی باز کارشناسان بخش شما: <span className="font-bold">{sectionSolo}</span>
            </p>
            <Link href="/oversight" className={btn.small}>
              مشاهده نظارت بر بخش
            </Link>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-base font-bold text-text">کارهای پیش رو</h2>
          {upcoming.length === 0 ? (
            <div className="rounded-[8px] border border-line bg-surface">
              <EmptyState title="کار بازی وجود ندارد" />
            </div>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((task) => (
                <li key={task.id}>
                  <TaskCard
                    task={{
                      id: task.id,
                      title: task.title,
                      type: task.type,
                      status: task.status,
                      priority: task.priority,
                      dueDate: task.dueDate,
                      sectionName: task.section?.name ?? null,
                      creatorName: task.creator.fullName,
                      assignees: task.assignees.map((a) => ({ id: a.user.id, fullName: a.user.fullName })),
                      overdue: isOverdue(task),
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-base font-bold text-text">هشدار عقب افتادگی کارهای گروهی</h2>
          {overdueTasks.length === 0 ? (
            <div className="rounded-[8px] border border-line bg-surface">
              <EmptyState title="کار گروهی عقب افتاده ای وجود ندارد" />
            </div>
          ) : (
            <ul className="space-y-3">
              {overdueTasks.map((task) => (
                <li key={task.id}>
                  <TaskCard
                    task={{
                      id: task.id,
                      title: task.title,
                      type: task.type,
                      status: task.status,
                      priority: task.priority,
                      dueDate: task.dueDate,
                      sectionName: task.section?.name ?? null,
                      creatorName: task.creator.fullName,
                      assignees: task.assignees.map((a) => ({ id: a.user.id, fullName: a.user.fullName })),
                      overdue: isOverdue(task),
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
