import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { assignableUsers } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { isoDate, today } from "@/lib/jalali";
import { toPickerPeople } from "@/lib/roles";
import { ScheduleForm } from "@/components/schedule-form";
import { PageHeader, btn } from "@/components/ui";

export const metadata = { title: "زمان بندی جدید" };

export default async function NewSchedulePage() {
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
        title="زمان بندی جدید"
        description="دوره تکرار را بر اساس تقویم شمسی تعیین کنید."
        actions={
          <Link href="/schedules" className={btn.secondary}>
            بازگشت به زمان بندی ها
          </Link>
        }
      />
      <div className="max-w-3xl">
        <ScheduleForm
          role={actor.role}
          people={toPickerPeople(people)}
          sections={sections.map((section) => ({ id: section.id, name: section.name }))}
          todayIso={isoDate(today())}
        />
      </div>
    </div>
  );
}
