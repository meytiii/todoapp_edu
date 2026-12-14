import type { Priority, TaskStatus, TaskType } from "@prisma/client";
import { isPastDay } from "@/lib/jalali";

// Shared by server pages and client forms (no server-only imports here).

export const TYPE_LABELS: Record<TaskType, string> = {
  SOLO: "شخصی",
  GROUP: "گروهی",
};

export const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "TODO", label: "انجام نشده" },
  { value: "IN_PROGRESS", label: "در حال انجام" },
  { value: "COMPLETED", label: "انجام شده" },
];

export const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: "LOW", label: "کم" },
  { value: "MEDIUM", label: "متوسط" },
  { value: "HIGH", label: "زیاد" },
  { value: "URGENT", label: "فوری" },
];

export type TaskWithPeople = {
  type: TaskType;
  status: TaskStatus;
  dueDate: Date | null;
};

/** Overdue alarm applies only to unfinished group tasks whose Jalali deadline has passed. */
export function isOverdue(task: TaskWithPeople) {
  return task.type === "GROUP" && task.status !== "COMPLETED" && !!task.dueDate && isPastDay(task.dueDate);
}
