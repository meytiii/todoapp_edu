// End-to-end smoke test against a running dev server and the dev database.
// Usage: npm run dev (in another terminal) && npx tsx --env-file=.env scripts/smoke.ts
// Creates fixtures with personnel codes 900001..900005 and removes them afterwards.
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { validateAssignees } from "../src/lib/rbac";
import { runScheduler } from "../src/lib/runner";
import { addDays, today } from "../src/lib/jalali";
import type { SessionUser } from "../src/lib/auth";

process.loadEnvFile?.(".env");
const BASE = process.env.SMOKE_BASE ?? "http://127.0.0.1:3100";
const prisma = new PrismaClient();

const CODES = ["900001", "900002", "900003", "900004", "900005"];

async function cleanup() {
  const users = await prisma.user.findMany({ where: { personnelCode: { in: CODES } } });
  const ids = users.map((user) => user.id);
  if (ids.length === 0) return;
  await prisma.task.deleteMany({
    where: { OR: [{ creatorId: { in: ids } }, { assignees: { some: { userId: { in: ids } } } }] },
  });
  await prisma.taskSchedule.deleteMany({ where: { creatorId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

async function tokenFor(userId: string) {
  return new SignJWT({ sub: userId, ver: 1 })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
}

async function http(path: string, token?: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (token) headers.set("cookie", `session=${token}`);
  const response = await fetch(`${BASE}${path}`, { ...init, headers, redirect: "manual" });
  const text = await response.text();
  return { status: response.status, location: response.headers.get("location"), text };
}

function session(user: { id: string; fullName: string; personnelCode: string; role: SessionUser["role"]; departmentId: string | null; sectionId: string | null }): SessionUser {
  return {
    id: user.id,
    fullName: user.fullName,
    personnelCode: user.personnelCode,
    role: user.role,
    departmentId: user.departmentId,
    departmentName: null,
    sectionId: user.sectionId,
    sectionName: null,
  };
}

async function main() {
  await cleanup();

  const department = await prisma.department.findUniqueOrThrow({ where: { name: "اداره حراست" } });
  const sections = await prisma.section.findMany({
    where: { departmentId: department.id },
    orderBy: { createdAt: "asc" },
  });
  assert.ok(sections.length >= 4, "seed must create four sections");
  const [sectionA, sectionB] = sections;

  const passwordHash = await bcrypt.hash("123456", 10);
  const create = (personnelCode: string, fullName: string, role: "DEPARTMENT_HEAD" | "SECTION_HEAD" | "SPECIALIST", sectionId: string | null) =>
    prisma.user.create({
      data: { personnelCode, fullName, role, departmentId: department.id, sectionId, passwordHash },
    });

  const deptHead = await create("900001", "رئیس آزمایشی", "DEPARTMENT_HEAD", null);
  const headA = await create("900002", "مسئول بخش الف", "SECTION_HEAD", sectionA.id);
  const headB = await create("900003", "مسئول بخش ب", "SECTION_HEAD", sectionB.id);
  const specA = await create("900004", "کارشناس الف", "SPECIALIST", sectionA.id);
  const specB = await create("900005", "کارشناس ب", "SPECIALIST", sectionB.id);

  // --- cross-section delegation rules ---
  const crossSpecialist = await validateAssignees(session(headA), [specB.id], [], headA.id);
  assert.equal(crossSpecialist.ok, false, "a section head must not add another section's specialist");

  const ownSpecialist = await validateAssignees(session(headA), [specA.id], [], headA.id);
  assert.equal(ownSpecialist.ok, true, "a section head can add their own specialist");

  const crossHead = await validateAssignees(session(headA), [headB.id], [], headA.id);
  assert.equal(crossHead.ok, true, "a section head can invite another section head");

  const deptHeadCross = await validateAssignees(session(deptHead), [specB.id], [], deptHead.id);
  assert.equal(deptHeadCross.ok, true, "the department head may assign anyone in the department");

  // A collaborating head may not drop the other section's specialist.
  const dropForeign = await validateAssignees(session(headB), [headB.id], [headB.id, specA.id], headB.id);
  assert.equal(dropForeign.ok, false, "a collaborating head cannot remove another section's member");

  // --- fixtures: tasks ---
  const soloB = await prisma.task.create({
    data: {
      title: "کار شخصی کارشناس ب",
      description: "توضیح",
      type: "SOLO",
      departmentId: department.id,
      sectionId: sectionB.id,
      creatorId: specB.id,
      dueDate: today(),
      assignees: { create: [{ userId: specB.id }] },
    },
  });

  const groupTask = await prisma.task.create({
    data: {
      title: "کار گروهی مشترک",
      description: "توضیح",
      type: "GROUP",
      departmentId: department.id,
      sectionId: sectionA.id,
      creatorId: headA.id,
      dueDate: addDays(today(), -1),
      assignees: { create: [{ userId: headA.id }, { userId: specA.id }, { userId: headB.id }, { userId: specB.id }] },
    },
  });

  const recentLog = await prisma.workLog.create({
    data: { taskId: groupTask.id, authorId: specA.id, body: "گزارش تازه" },
  });
  const oldLog = await prisma.workLog.create({
    data: {
      taskId: groupTask.id,
      authorId: specA.id,
      body: "گزارش قدیمی",
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
  });

  // --- page access ---
  const [deptToken, headAToken, headBToken, specAToken, specBToken] = await Promise.all(
    [deptHead, headA, headB, specA, specB].map((user) => tokenFor(user.id)),
  );

  assert.equal((await http("/login")).status, 200, "login page renders");
  assert.equal((await http("/dashboard")).status, 307, "anonymous users are redirected to login");
  assert.equal((await http("/dashboard", deptToken)).status, 200, "department head dashboard");
  assert.equal((await http("/oversight", headAToken)).status, 200, "section head oversight");
  assert.equal((await http("/oversight", specAToken)).status, 307, "specialists have no oversight page");
  assert.equal((await http("/tasks/new", specAToken)).status, 200, "specialist task form");

  const soloAsHeadA = await http(`/tasks/${soloB.id}`, headAToken);
  assert.equal(soloAsHeadA.status, 404, "another section's solo task stays hidden from a section head");
  assert.equal((await http(`/tasks/${soloB.id}`, deptToken)).status, 200, "department head sees every solo task");
  assert.equal((await http(`/tasks/${soloB.id}`, specBToken)).status, 200, "owner sees their solo task");
  assert.equal((await http(`/tasks/${soloB.id}`, specAToken)).status, 404, "colleagues cannot read a solo task");
  assert.equal((await http(`/tasks/${groupTask.id}`, specBToken)).status, 200, "group member sees the group task");
  assert.equal((await http(`/tasks/${groupTask.id}`, deptToken)).status, 200, "department head sees the group task");

  // The overdue alarm is rendered for the overdue group task.
  const groupPage = await http(`/tasks/${groupTask.id}`, headAToken);
  assert.ok(groupPage.text.includes("overdue-alarm"), "overdue group task carries the alarm class");

  // --- 1 hour work log lock through the API ---
  const patchOld = await http(`/api/worklogs/${oldLog.id}`, specAToken, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ body: "تلاش برای ویرایش" }),
  });
  assert.equal(patchOld.status, 403, "work logs lock after 60 minutes");

  const deleteOld = await http(`/api/worklogs/${oldLog.id}`, specAToken, { method: "DELETE" });
  assert.equal(deleteOld.status, 403, "locked work logs cannot be deleted");

  const patchRecent = await http(`/api/worklogs/${recentLog.id}`, specAToken, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ body: "گزارش ویرایش شده" }),
  });
  assert.equal(patchRecent.status, 200, "fresh work logs are editable");
  const stillFresh = await prisma.workLog.findUniqueOrThrow({ where: { id: recentLog.id } });
  assert.equal(stillFresh.createdAt.getTime(), recentLog.createdAt.getTime(), "editing never moves createdAt");

  const patchForeign = await http(`/api/worklogs/${recentLog.id}`, specBToken, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ body: "تلاش غیرمجاز" }),
  });
  assert.equal(patchForeign.status, 403, "only the author can edit a work log");

  // --- notifications + scheduler idempotency ---
  await runScheduler();
  const overdueNotifications = await prisma.notification.count({
    where: { taskId: groupTask.id, type: "TASK_OVERDUE" },
  });
  assert.ok(overdueNotifications >= 4, "overdue group task notifies its participants");
  await runScheduler();
  assert.equal(
    await prisma.notification.count({ where: { taskId: groupTask.id, type: "TASK_OVERDUE" } }),
    overdueNotifications,
    "overdue notifications are not duplicated",
  );

  const schedule = await prisma.taskSchedule.create({
    data: {
      title: "کار روزانه آزمایشی",
      description: "توضیح",
      type: "SOLO",
      recurrence: "DAILY",
      startDate: addDays(today(), -4),
      lastRunAt: addDays(today(), -5),
      departmentId: department.id,
      sectionId: sectionA.id,
      creatorId: specA.id,
      assignees: { create: [{ userId: specA.id }] },
    },
  });
  await runScheduler();
  const firstRun = await prisma.task.count({ where: { scheduleId: schedule.id } });
  await runScheduler();
  const secondRun = await prisma.task.count({ where: { scheduleId: schedule.id } });
  assert.ok(firstRun > 0, "the scheduler generates instances");
  assert.equal(secondRun, firstRun, "running the scheduler again creates no duplicates");

  console.log("smoke ok —", {
    pages: "rbac + rendering",
    workLogs: "1h lock enforced",
    notifications: overdueNotifications,
    scheduledInstances: firstRun,
  });

  await cleanup();
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => undefined);
  await prisma.$disconnect();
  process.exitCode = 1;
});
