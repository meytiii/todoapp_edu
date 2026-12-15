import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatJalali, toFa } from "@/lib/jalali";
import { recurrenceLabel } from "@/lib/schedules-shared";
import { TYPE_LABELS } from "@/lib/tasks-shared";
import { toggleScheduleAction } from "@/actions/schedules";
import { EmptyState, NeutralBadge, PageHeader, Table, btn } from "@/components/ui";

export const metadata = { title: "زمان بندی ها" };

export default async function SchedulesPage() {
  const actor = await requireUser();
  if (actor.role === "SUPERUSER") redirect("/admin/users");

  const schedules = await prisma.taskSchedule.findMany({
    where:
      actor.role === "DEPARTMENT_HEAD"
        ? { departmentId: actor.departmentId ?? undefined }
        : {
            OR: [
              { creatorId: actor.id },
              { assignees: { some: { userId: actor.id } } },
            ],
          },
    include: {
      creator: { select: { fullName: true } },
      assignees: { include: { user: { select: { fullName: true } } } },
      _count: { select: { tasks: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="زمان بندی ها"
        description="کارهای تکرارشونده شمسی. نمونه های کار به صورت خودکار ساخته می شوند و تکرار نمی شوند."
        bannerSrc="/images/schedules.webp"
        actions={
          <Link href="/schedules/new" className={btn.primary}>
            زمان بندی جدید
          </Link>
        }
      />

      {schedules.length === 0 ? (
        <div className="rounded-[8px] border border-line bg-surface">
          <EmptyState
            title="زمان بندی ثبت نشده است"
            description="برای کارهای تکرارشونده، یک زمان بندی روزانه، هفتگی، ماهانه یا سالانه بسازید."
            action={
              <Link href="/schedules/new" className={btn.secondary}>
                ثبت زمان بندی
              </Link>
            }
          />
        </div>
      ) : (
        <Table head={["عنوان", "نوع", "تکرار", "شروع", "اعضا", "نمونه ها", "وضعیت", "عملیات"]}>
          {schedules.map((schedule) => (
            <tr key={schedule.id} className="hover:bg-[#FBF9F5]">
              <td className="px-4 py-3 text-sm font-medium text-text">{schedule.title}</td>
              <td className="px-4 py-3 text-sm text-text/70">{TYPE_LABELS[schedule.type]}</td>
              <td className="px-4 py-3 text-sm text-text/70">{recurrenceLabel(schedule)}</td>
              <td className="px-4 py-3 text-sm text-text/70">{formatJalali(schedule.startDate)}</td>
              <td className="px-4 py-3 text-sm text-text/70">
                {toFa(schedule.assignees.length)} نفر
              </td>
              <td className="px-4 py-3 text-sm text-text/70">{toFa(schedule._count.tasks)}</td>
              <td className="px-4 py-3">
                {schedule.isActive ? (
                  <span className="inline-flex h-[24px] items-center rounded-full bg-ink px-2.5 text-[0.8125rem] text-white">
                    فعال
                  </span>
                ) : (
                  <NeutralBadge>متوقف</NeutralBadge>
                )}
              </td>
              <td className="px-4 py-3">
                {actor.role === "DEPARTMENT_HEAD" || schedule.creatorId === actor.id ? (
                  <form action={toggleScheduleAction}>
                    <input type="hidden" name="id" value={schedule.id} />
                    <button type="submit" className={btn.small}>
                      {schedule.isActive ? "توقف" : "فعال کردن"}
                    </button>
                  </form>
                ) : (
                  <span className="text-[0.8125rem] text-text/35">—</span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
