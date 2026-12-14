import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { assignableUsers } from "@/lib/rbac";
import { getTaskForUser } from "@/lib/tasks";
import { isoDate, today } from "@/lib/jalali";
import { toPickerPeople, type PickerPerson } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { TaskForm } from "@/components/task-form";
import { PageHeader, btn } from "@/components/ui";

export const metadata = { title: "ویرایش کار" };

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  const { id } = await params;
  const result = await getTaskForUser(id, actor);
  if (!result) notFound();
  if (!result.caps.editDetails) redirect(`/tasks/${id}`);

  const { task, caps } = result;
  const allowed = caps.editAssignees ? toPickerPeople(await assignableUsers(actor)) : [];
  const allowedIds = new Set(allowed.map((person) => person.id));
  const currentIds = task.assignees.map((a) => a.userId);

  // Assigned people outside the actor's reach stay in the list, locked, so the
  // server keeps them and only their own section head can change them.
  const outsiders: PickerPerson[] = task.assignees
    .filter((a) => !allowedIds.has(a.userId))
    .map((a) => ({
      id: a.user.id,
      fullName: a.user.fullName,
      role: a.user.role,
      sectionName: a.user.section?.name ?? null,
    }));

  const sections =
    actor.role === "DEPARTMENT_HEAD" && actor.departmentId
      ? await prisma.section.findMany({
          where: { departmentId: actor.departmentId, isActive: true },
          orderBy: { name: "asc" },
        })
      : [];

  return (
    <div>
      <PageHeader
        title="ویرایش کار"
        description={task.title}
        actions={
          <Link href={`/tasks/${task.id}`} className={btn.secondary}>
            بازگشت به کار
          </Link>
        }
      />
      <div className="max-w-3xl">
        <TaskForm
          mode="edit"
          role={actor.role}
          todayIso={isoDate(today())}
          people={[...allowed, ...outsiders]}
          lockedIds={outsiders.map((person) => person.id)}
          sections={sections.map((section) => ({ id: section.id, name: section.name }))}
          defaults={{
            id: task.id,
            title: task.title,
            description: task.description,
            type: task.type,
            priority: task.priority,
            dueDate: task.dueDate ? isoDate(task.dueDate) : null,
            sectionId: task.sectionId,
            assigneeIds: currentIds,
          }}
        />
      </div>
    </div>
  );
}
