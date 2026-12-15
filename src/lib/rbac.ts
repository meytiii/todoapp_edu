import "server-only";
import type { Prisma, Role, TaskStatus, TaskType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";

type Person = { role: Role; sectionId: string | null };

export type TaskForAccess = {
  creatorId: string;
  departmentId: string;
  type: TaskType;
  status: TaskStatus;
  creator: Person;
  assignees: { userId: string; user: Person }[];
};

export type TaskCapabilities = {
  view: boolean;
  editDetails: boolean;
  editAssignees: boolean;
  complete: boolean;
  addWorkLog: boolean;
  /** Read the per-member "seen at" column on a group task. */
  viewSeenAt: boolean;
};

const NONE: TaskCapabilities = {
  view: false,
  editDetails: false,
  editAssignees: false,
  complete: false,
  addWorkLog: false,
  viewSeenAt: false,
};

function isAssignedTo(task: TaskForAccess, userId: string) {
  return task.assignees.some((a) => a.userId === userId);
}

/** A specialist of the actor's own section — the people a Section Head may oversee. */
function isOwnSectionSpecialist(actor: SessionUser, person: Person) {
  return person.role === "SPECIALIST" && person.sectionId !== null && person.sectionId === actor.sectionId;
}

/**
 * The single source of truth for task permissions. Every server action and page
 * funnels through this; the UI only mirrors what it returns.
 */
export function taskCapabilities(actor: SessionUser, task: TaskForAccess): TaskCapabilities {
  if (actor.role === "SUPERUSER") return NONE;
  if (!actor.departmentId || task.departmentId !== actor.departmentId) return NONE;

  const assigned = isAssignedTo(task, actor.id);
  const isCreator = task.creatorId === actor.id;
  const isDepartmentHead = actor.role === "DEPARTMENT_HEAD";
  const isSectionHead = actor.role === "SECTION_HEAD";

  const overseesSolo =
    isSectionHead &&
    task.type === "SOLO" &&
    (isOwnSectionSpecialist(actor, task.creator) ||
      task.assignees.some((a) => isOwnSectionSpecialist(actor, a.user)));

  const view = isDepartmentHead || isCreator || assigned || overseesSolo;
  if (!view) return NONE;

  const editDetails =
    isDepartmentHead || isCreator || (task.type === "SOLO" && assigned);

  const complete =
    isDepartmentHead || (task.type === "SOLO" ? isCreator || assigned : isCreator);

  const editAssignees =
    isDepartmentHead ||
    (task.type === "GROUP" && (isCreator || (assigned && isSectionHead))) ||
    (task.type === "SOLO" && isDepartmentHead);

  const addWorkLog = task.type === "GROUP" && (isCreator || assigned);

  // Like office correspondence: only the person who opened the task and the
  // department head may see when each member read it.
  const viewSeenAt = task.type === "GROUP" && (isDepartmentHead || isCreator);

  return { view, editDetails, editAssignees, complete, addWorkLog, viewSeenAt };
}

/** List/query filter mirroring `taskCapabilities().view`. */
export function visibleTasksWhere(actor: SessionUser): Prisma.TaskWhereInput {
  if (actor.role === "SUPERUSER" || !actor.departmentId) return { id: "__none__" };
  if (actor.role === "DEPARTMENT_HEAD") return { departmentId: actor.departmentId };

  const personal: Prisma.TaskWhereInput[] = [
    { creatorId: actor.id },
    { assignees: { some: { userId: actor.id } } },
  ];

  if (actor.role === "SECTION_HEAD" && actor.sectionId) {
    personal.push({
      type: "SOLO",
      OR: [
        { creator: { role: "SPECIALIST", sectionId: actor.sectionId } },
        { assignees: { some: { user: { role: "SPECIALIST", sectionId: actor.sectionId } } } },
      ],
    });
  }

  return { departmentId: actor.departmentId, OR: personal };
}

/**
 * People the actor may put on a task. Enforces the cross-section rule:
 * a Section Head reaches their own specialists and the heads of other sections,
 * never another section's specialists.
 */
export async function assignableUsers(actor: SessionUser) {
  if (!actor.departmentId || actor.role === "SUPERUSER" || actor.role === "SPECIALIST") return [];

  const where: Prisma.UserWhereInput =
    actor.role === "DEPARTMENT_HEAD"
      ? { departmentId: actor.departmentId, isActive: true, role: { not: "SUPERUSER" } }
      : {
          departmentId: actor.departmentId,
          isActive: true,
          OR: [
            { role: "SECTION_HEAD" },
            ...(actor.sectionId
              ? [{ role: "SPECIALIST" as const, sectionId: actor.sectionId }]
              : []),
          ],
        };

  return prisma.user.findMany({
    where,
    include: { section: true },
    orderBy: [{ section: { name: "asc" } }, { fullName: "asc" }],
  });
}

export type AssigneeValidation =
  | { ok: true; ids: string[] }
  | { ok: false; error: string };

/**
 * Validates a desired assignee list. `currentIds` are the existing assignees;
 * members the actor may not manage are kept as-is and cannot be dropped.
 */
export async function validateAssignees(
  actor: SessionUser,
  desiredIds: string[],
  currentIds: string[] = [],
  creatorId?: string,
): Promise<AssigneeValidation> {
  const unique = [...new Set(desiredIds)].filter(Boolean);
  if (creatorId && !unique.includes(creatorId)) unique.push(creatorId);

  if (unique.length === 0) return { ok: false, error: "حداقل یک نفر باید به کار گروهی اختصاص یابد." };

  const allowed = new Set((await assignableUsers(actor)).map((u) => u.id));
  const current = new Set(currentIds);
  const kept = unique.filter((id) => current.has(id));
  const added = unique.filter((id) => !current.has(id));

  if (added.some((id) => !allowed.has(id))) {
    return {
      ok: false,
      error:
        actor.role === "SECTION_HEAD"
          ? "کارشناس مسئول فقط می تواند کارشناسان بخش خود و کارشناسان مسئول سایر بخش ها را اضافه کند."
          : "امکان اختصاص این کاربر وجود ندارد.",
    };
  }

  const dropped = currentIds.filter((id) => !unique.includes(id));
  if (dropped.some((id) => !allowed.has(id))) {
    return { ok: false, error: "حذف اعضای سایر بخش ها مجاز نیست." };
  }

  return { ok: true, ids: [...kept, ...added] };
}

export function assertCan<T>(value: T | false | null | undefined, message = "دسترسی غیرمجاز."): T {
  if (!value) throw new Error(message);
  return value;
}

export const FORBIDDEN = "دسترسی غیرمجاز.";
