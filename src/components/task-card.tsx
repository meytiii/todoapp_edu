import Link from "next/link";
import { CalendarDays, Users } from "lucide-react";
import type { Priority, TaskStatus, TaskType } from "@prisma/client";
import { formatJalali, toFa } from "@/lib/jalali";
import { OverdueBadge, PriorityBadge, StatusBadge } from "@/components/ui";

export type TaskCardData = {
  id: string;
  title: string;
  type: TaskType;
  status: TaskStatus;
  priority: Priority;
  dueDate: Date | null;
  sectionName: string | null;
  creatorName: string;
  assignees: { id: string; fullName: string }[];
  overdue: boolean;
};

export function TaskCard({ task }: { task: TaskCardData }) {
  return (
    <Link
      href={`/tasks/${task.id}`}
      className={`block rounded-[8px] border border-line bg-surface p-4 transition-colors hover:bg-[#FBF9F5] ${
        task.overdue ? "overdue-alarm" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-medium text-text">{task.title}</h3>
          <span className="inline-flex h-[24px] items-center rounded-full border border-line bg-head px-2.5 text-[0.8125rem] text-text/70">
            {task.type === "GROUP" ? "گروهی" : "شخصی"}
          </span>
          {task.overdue ? <OverdueBadge /> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          <StatusBadge status={task.status} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8125rem] text-text/55">
        <span className="flex items-center gap-1">
          <CalendarDays size={13} className="text-text/40" aria-hidden />
          مهلت: {formatJalali(task.dueDate)}
        </span>
        {task.type === "GROUP" ? (
          <span className="flex items-center gap-1">
            <Users size={13} className="text-text/40" aria-hidden />
            {toFa(task.assignees.length)} عضو
          </span>
        ) : (
          <span>مسئول: {task.assignees[0]?.fullName ?? task.creatorName}</span>
        )}
        {task.sectionName ? <span>بخش: {task.sectionName}</span> : null}
        {task.type === "GROUP" ? <span>ایجاد: {task.creatorName}</span> : null}
      </div>
    </Link>
  );
}
