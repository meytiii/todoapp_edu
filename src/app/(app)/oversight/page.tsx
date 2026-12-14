import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatJalali, toFa } from "@/lib/jalali";
import { isOverdue } from "@/lib/tasks";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/components/ui";
import { EmptyState, NeutralBadge, OverdueBadge, PageHeader, Table, Stat } from "@/components/ui";

export const metadata = { title: "نظارت" };

export default async function OversightPage() {
  const actor = await requireUser();
  if (actor.role !== "SECTION_HEAD" && actor.role !== "DEPARTMENT_HEAD") redirect("/dashboard");

  const isSectionHead = actor.role === "SECTION_HEAD";

  // Section heads see the solo work of their own specialists; department heads
  // see every solo task of the whole department.
  const soloTasks = await prisma.task.findMany({
    where: {
      type: "SOLO",
      departmentId: actor.departmentId ?? "__none__",
      ...(isSectionHead
        ? {
            OR: [
              { creator: { role: "SPECIALIST", sectionId: actor.sectionId ?? "__none__" } },
              {
                assignees: {
                  some: { user: { role: "SPECIALIST", sectionId: actor.sectionId ?? "__none__" } },
                },
              },
            ],
          }
        : { creator: { role: { in: ["SPECIALIST", "SECTION_HEAD"] } } }),
    },
    include: {
      creator: { select: { fullName: true, section: true } },
      assignees: { include: { user: { select: { fullName: true, section: true } } } },
    },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 200,
  });

  const groupStats = await prisma.task.groupBy({
    by: ["status"],
    where: { departmentId: actor.departmentId ?? "__none__", type: "GROUP" },
    _count: { _all: true },
  });
  const groupTotal = groupStats.reduce((sum, row) => sum + row._count._all, 0);

  return (
    <div>
      <PageHeader
        title={isSectionHead ? "نظارت بر کارهای بخش" : "نظارت بر کارهای واحد"}
        description={
          isSectionHead
            ? "کارهای شخصی کارشناسان بخش شما. این نما فقط خواندنی است."
            : "کارهای شخصی کارکنان اداره، برای نظارت و کنترل."
        }
      />

      {isSectionHead ? null : (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Stat label="کارهای گروهی واحد" value={groupTotal} />
          <Stat
            label="کارهای گروهی باز"
            value={groupStats
              .filter((row) => row.status !== "COMPLETED")
              .reduce((sum, row) => sum + row._count._all, 0)}
          />
          <Stat
            label="کارهای شخصی"
            value={soloTasks.length}
          />
        </div>
      )}

      {soloTasks.length === 0 ? (
        <div className="rounded-[8px] border border-line bg-surface">
          <EmptyState title="کاری برای نظارت وجود ندارد" description="کارهای شخصی کارشناسان اینجا نمایش داده می شوند." />
        </div>
      ) : (
        <Table head={["کار", "مسئول", "بخش", "وضعیت", "اولویت", "مهلت"]}>
          {soloTasks.map((task) => {
            const owner = task.assignees[0]?.user ?? task.creator;
            return (
              <tr key={task.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3">
                  <Link href={`/tasks/${task.id}`} className="text-[13px] font-medium text-text hover:underline">
                    {task.title}
                  </Link>
                </td>
                <td className="px-4 py-3 text-[13px] text-text/70">{owner.fullName}</td>
                <td className="px-4 py-3 text-[13px] text-text/60">{owner.section?.name ?? "—"}</td>
                <td className="px-4 py-3 text-[13px] text-text/70">{STATUS_LABELS[task.status]}</td>
                <td className="px-4 py-3 text-[13px] text-text/70">{PRIORITY_LABELS[task.priority]}</td>
                <td className="px-4 py-3 text-[13px] text-text/70">
                  <span className="flex items-center gap-2">
                    {formatJalali(task.dueDate)}
                    {isOverdue(task) ? <OverdueBadge /> : null}
                  </span>
                </td>
              </tr>
            );
          })}
        </Table>
      )}

      <p className="mt-4 text-[12px] text-text/45">
        مجموع {toFa(soloTasks.length)} کار شخصی در این نما نمایش داده شده است.
      </p>
      {isSectionHead ? (
        <p className="mt-1 flex items-center gap-2 text-[12px] text-text/45">
          <NeutralBadge>فقط خواندنی</NeutralBadge>
          ویرایش کارهای شخصی کارشناسان فقط توسط خودشان یا رئیس واحد انجام می شود.
        </p>
      ) : null}
    </div>
  );
}
