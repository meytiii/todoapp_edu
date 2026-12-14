import "server-only";
import { prisma } from "@/lib/prisma";
import { taskCapabilities, type TaskCapabilities } from "@/lib/rbac";
import type { SessionUser } from "@/lib/auth";

export {
  TYPE_LABELS,
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  isOverdue,
  type TaskWithPeople,
} from "@/lib/tasks-shared";

/** Minimal relation set needed by taskCapabilities(). */
export const accessInclude = {
  creator: { select: { role: true, sectionId: true } },
  assignees: { include: { user: { select: { role: true, sectionId: true } } } },
} as const;

export const taskInclude = {
  creator: { select: { id: true, fullName: true, role: true, sectionId: true } },
  completedBy: { select: { fullName: true } },
  section: true,
  department: true,
  assignees: {
    include: {
      user: { select: { id: true, fullName: true, role: true, sectionId: true, section: true } },
    },
  },
  attachments: { orderBy: { createdAt: "asc" } },
} as const;

export async function getTaskForUser(id: string, actor: SessionUser) {
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      ...taskInclude,
      workLogs: {
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, fullName: true, role: true } },
          attachments: true,
        },
      },
    },
  });
  if (!task) return null;

  const caps: TaskCapabilities = taskCapabilities(actor, task);
  if (!caps.view) return null;
  return { task, caps };
}
