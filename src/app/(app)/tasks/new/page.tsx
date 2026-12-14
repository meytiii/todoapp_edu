import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { assignableUsers } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { isoDate, today } from "@/lib/jalali";
import { toPickerPeople } from "@/lib/roles";
import { TaskForm } from "@/components/task-form";
import { PageHeader, btn } from "@/components/ui";

export const metadata = { title: "ثبت کار جدید" };

export default async function NewTaskPage() {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER" || !actor.departmentId) redirect("/dashboard");

  const [people, sections] = await Promise.all([
    assignableUsers(actor),
    actor.role === "DEPARTMENT_HEAD"
      ? prisma.section.findMany({
          where: { departmentId: actor.departmentId, isActive: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="ثبت کار جدید"
        description="نوع کار، مهلت شمسی و اعضای آن را مشخص کنید."
        actions={
          <Link href="/tasks" className={btn.secondary}>
            بازگشت به کارها
          </Link>
        }
      />
      <div className="max-w-3xl">
        <TaskForm
          mode="create"
          role={actor.role}
          people={toPickerPeople(people)}
          sections={sections.map((section) => ({ id: section.id, name: section.name }))}
          todayIso={isoDate(today())}
        />
      </div>
    </div>
  );
}
