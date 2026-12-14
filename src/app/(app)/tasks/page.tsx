import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import type { Prisma, Priority, TaskStatus, TaskType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleTasksWhere } from "@/lib/rbac";
import { isOverdue, taskInclude } from "@/lib/tasks";
import { PRIORITY_OPTIONS, STATUS_OPTIONS } from "@/lib/tasks-shared";
import { today } from "@/lib/jalali";
import { TaskCard } from "@/components/task-card";
import { EmptyState, PageHeader, btn, input, label } from "@/components/ui";

export const metadata = { title: "کارها" };

type Search = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

export default async function TasksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER") redirect("/admin/users");

  const params = await searchParams;
  const typeParam = single(params.type);
  const type: TaskType | undefined = typeParam === "SOLO" || typeParam === "GROUP" ? typeParam : undefined;
  const statusParam = single(params.status);
  const status = STATUS_OPTIONS.some((option) => option.value === statusParam)
    ? (statusParam as TaskStatus)
    : undefined;
  const priorityParam = single(params.priority);
  const priority = PRIORITY_OPTIONS.some((option) => option.value === priorityParam)
    ? (priorityParam as Priority)
    : undefined;
  const sectionId = single(params.section);
  const overdue = single(params.overdue) === "1";
  const query = single(params.q).trim();

  const filters: Prisma.TaskWhereInput[] = [];
  if (type) filters.push({ type });
  if (status) filters.push({ status });
  if (priority) filters.push({ priority });
  if (sectionId) filters.push({ sectionId });
  if (query) {
    filters.push({
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ],
    });
  }
  if (overdue) {
    filters.push({ type: "GROUP", status: { not: "COMPLETED" }, dueDate: { lt: today() } });
  }

  const [tasks, sections] = await Promise.all([
    prisma.task.findMany({
      where: { AND: [visibleTasksWhere(actor), ...filters] },
      include: taskInclude,
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.section.findMany({
      where: { departmentId: actor.departmentId ?? undefined, isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const tab = (value: string, text: string) => {
    const active = typeParam === value;
    return (
      <Link
        href={value ? `/tasks?type=${value}` : "/tasks"}
        className={`rounded-[6px] px-3 py-1.5 text-[13px] transition-colors ${
          active ? "bg-ink font-medium text-white" : "border border-line bg-surface text-text hover:bg-hover"
        }`}
      >
        {text}
      </Link>
    );
  };

  return (
    <div>
      <PageHeader
        title="کارها"
        description="کارهای شخصی، کارهای گروهی و کارهای در دسترس شما."
        actions={
          <Link href="/tasks/new" className={btn.primary}>
            ثبت کار جدید
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tab("", "همه")}
        {tab("SOLO", "کارهای شخصی")}
        {tab("GROUP", "کارهای گروهی")}
      </div>

      <form method="get" className="mb-5 rounded-[8px] border border-line bg-surface p-4">
        {type ? <input type="hidden" name="type" value={type} /> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className={label} htmlFor="status">
              وضعیت
            </label>
            <select id="status" name="status" defaultValue={status ?? ""} className={input}>
              <option value="">همه</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="priority">
              اولویت
            </label>
            <select id="priority" name="priority" defaultValue={priority ?? ""} className={input}>
              <option value="">همه</option>
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="section">
              بخش
            </label>
            <select id="section" name="section" defaultValue={sectionId} className={input}>
              <option value="">همه</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="q">
              جستجو
            </label>
            <input id="q" name="q" defaultValue={query} placeholder="عنوان یا شرح کار" className={input} />
          </div>
          <div className="flex items-end gap-2">
            <label className="flex h-[38px] items-center gap-2 text-[12px] text-text">
              <input type="checkbox" name="overdue" value="1" defaultChecked={overdue} />
              فقط عقب افتاده
            </label>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button type="submit" className={btn.secondary}>
            <Search size={14} aria-hidden />
            اعمال فیلتر
          </button>
          <Link href={type ? `/tasks?type=${type}` : "/tasks"} className="text-[12px] text-text/50 hover:text-text">
            حذف فیلتر ها
          </Link>
        </div>
      </form>

      {tasks.length === 0 ? (
        <div className="rounded-[8px] border border-line bg-surface">
          <EmptyState
            title="کاری یافت نشد"
            description="با فیلتر های فعلی کاری وجود ندارد. می توانید کار جدیدی ثبت کنید."
            action={
              <Link href="/tasks/new" className={btn.secondary}>
                ثبت کار جدید
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {tasks.map((task) => (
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
    </div>
  );
}
