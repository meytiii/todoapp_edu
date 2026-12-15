"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, hashPassword } from "@/lib/auth";
import { toEn } from "@/lib/jalali";
import { validateNewPassword } from "@/lib/password-policy";
import type { ActionState } from "@/lib/types";

const DEFAULT_PASSWORD = "123456";
const ASSIGNABLE_ROLES: Role[] = ["DEPARTMENT_HEAD", "SECTION_HEAD", "SPECIALIST"];

class ActionValidationError extends Error {}

async function superuser() {
  return requireRole("SUPERUSER");
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function revalidateAdmin() {
  revalidatePath("/admin/departments");
  revalidatePath("/admin/sections");
  revalidatePath("/admin/users");
}

async function assignDepartmentHead(
  tx: Prisma.TransactionClient,
  departmentId: string,
  headUserId: string,
) {
  const candidate = await tx.user.findUnique({ where: { id: headUserId } });
  if (!candidate || !candidate.isActive || candidate.role !== "DEPARTMENT_HEAD") {
    throw new ActionValidationError("فقط کاربر با نقش رئیس اداره قابل انتخاب است.");
  }
  if (candidate.departmentId && candidate.departmentId !== departmentId) {
    throw new ActionValidationError(
      "این کاربر در حال حاضر رئیس اداره دیگری است. ابتدا سمت قبلی او را آزاد کنید.",
    );
  }

  // Unassign any previous head from this department while preserving their role.
  await tx.user.updateMany({
    where: { departmentId, role: "DEPARTMENT_HEAD", id: { not: headUserId } },
    data: { departmentId: null, sectionId: null },
  });

  // Keep sectionId if the head stays in the same department; clear it if reassigned elsewhere.
  const keepSection = candidate.departmentId === departmentId ? candidate.sectionId : null;
  await tx.user.update({
    where: { id: headUserId },
    data: { departmentId, sectionId: keepSection },
  });
}

async function assignSectionHead(
  tx: Prisma.TransactionClient,
  sectionId: string,
  departmentId: string,
  headUserId: string,
) {
  const candidate = await tx.user.findUnique({ where: { id: headUserId } });
  if (
    !candidate ||
    !candidate.isActive ||
    (candidate.role !== "SECTION_HEAD" && candidate.role !== "DEPARTMENT_HEAD")
  ) {
    throw new ActionValidationError("فقط کارشناس مسئول یا رئیس اداره قابل انتخاب است.");
  }
  if (candidate.sectionId && candidate.sectionId !== sectionId) {
    throw new ActionValidationError(
      "این کاربر در حال حاضر مدیر بخش دیگری است. ابتدا سمت قبلی او را آزاد کنید.",
    );
  }
  if (candidate.role === "DEPARTMENT_HEAD") {
    if (candidate.departmentId && candidate.departmentId !== departmentId) {
      throw new ActionValidationError("این رئیس اداره مربوط به اداره دیگری است.");
    }
    if (!candidate.departmentId) {
      const existingDeptHead = await tx.user.findFirst({
        where: { departmentId, role: "DEPARTMENT_HEAD", isActive: true, id: { not: headUserId } },
        select: { id: true },
      });
      if (existingDeptHead) {
        throw new ActionValidationError(
          "این اداره از قبل رئیس اداره دارد. فقط رئیس همان اداره یا یک کارشناس مسئول می تواند مدیر این بخش باشد.",
        );
      }
    }
  }

  // Unassign any previous manager from this section while preserving their role.
  await tx.user.updateMany({
    where: {
      sectionId,
      role: { in: ["SECTION_HEAD", "DEPARTMENT_HEAD"] },
      id: { not: headUserId },
    },
    data: { sectionId: null },
  });

  await tx.user.update({
    where: { id: headUserId },
    data: { departmentId, sectionId },
  });
}

export async function createDepartmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const name = text(formData, "name");
  const subtitle = text(formData, "subtitle");
  const headUserId = text(formData, "headUserId");
  if (!name) return { error: "نام اداره الزامی است." };
  if (name.length > 120 || subtitle.length > 200) {
    return { error: "طول نام اداره یا سازمان بیش از حد مجاز است." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const department = await tx.department.create({
        data: { name, subtitle: subtitle || null },
      });
      if (headUserId) {
        await assignDepartmentHead(tx, department.id, headUserId);
      }
    });
  } catch (error) {
    if (error instanceof ActionValidationError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "اداره ای با این نام وجود دارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "اداره ثبت شد." };
}

export async function updateDepartmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const id = text(formData, "id");
  const name = text(formData, "name");
  const subtitle = text(formData, "subtitle");
  const headUserId = text(formData, "headUserId");
  if (!id || !name) return { error: "نام اداره الزامی است." };
  if (name.length > 120 || subtitle.length > 200) {
    return { error: "طول نام اداره یا سازمان بیش از حد مجاز است." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.department.update({
        where: { id },
        data: { name, subtitle: subtitle || null },
      });
      if (headUserId) {
        await assignDepartmentHead(tx, id, headUserId);
      } else {
        await tx.user.updateMany({
          where: { departmentId: id, role: "DEPARTMENT_HEAD" },
          data: { departmentId: null, sectionId: null },
        });
      }
    });
  } catch (error) {
    if (error instanceof ActionValidationError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "اداره ای با این نام وجود دارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "تغییرات ذخیره شد." };
}

export async function toggleDepartmentAction(formData: FormData) {
  await superuser();
  const id = text(formData, "id");
  const department = await prisma.department.findUniqueOrThrow({ where: { id } });
  await prisma.department.update({
    where: { id },
    data: { isActive: !department.isActive },
  });
  revalidateAdmin();
}

export async function createSectionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const name = text(formData, "name");
  const departmentId = text(formData, "departmentId");
  const headUserId = text(formData, "headUserId");
  if (!name || !departmentId) return { error: "نام بخش و اداره الزامی است." };
  if (name.length > 120) return { error: "نام بخش نباید بیش از ۱۲۰ کاراکتر باشد." };

  try {
    await prisma.$transaction(async (tx) => {
      const section = await tx.section.create({ data: { name, departmentId } });
      if (headUserId) {
        await assignSectionHead(tx, section.id, departmentId, headUserId);
      }
    });
  } catch (error) {
    if (error instanceof ActionValidationError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "این بخش در اداره انتخاب شده وجود دارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "بخش ثبت شد." };
}

export async function updateSectionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const id = text(formData, "id");
  const name = text(formData, "name");
  const departmentId = text(formData, "departmentId");
  const headUserId = text(formData, "headUserId");
  if (!id || !name || !departmentId) return { error: "نام بخش و اداره الزامی است." };
  if (name.length > 120) return { error: "نام بخش نباید بیش از ۱۲۰ کاراکتر باشد." };

  try {
    await prisma.$transaction(async (tx) => {
      const previous = await tx.section.findUniqueOrThrow({
        where: { id },
        select: { departmentId: true },
      });
      await tx.section.update({ where: { id }, data: { name, departmentId } });
      if (previous.departmentId !== departmentId) {
        await tx.user.updateMany({
          where: { sectionId: id, role: { not: "DEPARTMENT_HEAD" } },
          data: { departmentId },
        });
        await tx.user.updateMany({
          where: { sectionId: id, role: "DEPARTMENT_HEAD" },
          data: { sectionId: null },
        });
      }
      if (headUserId) {
        await assignSectionHead(tx, id, departmentId, headUserId);
      } else {
        await tx.user.updateMany({
          where: { sectionId: id, role: { in: ["SECTION_HEAD", "DEPARTMENT_HEAD"] } },
          data: { sectionId: null },
        });
      }
    });
  } catch (error) {
    if (error instanceof ActionValidationError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "این بخش در اداره انتخاب شده وجود دارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "تغییرات ذخیره شد." };
}

export async function toggleSectionAction(formData: FormData) {
  await superuser();
  const id = text(formData, "id");
  const section = await prisma.section.findUniqueOrThrow({ where: { id } });
  await prisma.section.update({ where: { id }, data: { isActive: !section.isActive } });
  revalidateAdmin();
}

function parseRole(value: string): Role | null {
  return ASSIGNABLE_ROLES.includes(value as Role) ? (value as Role) : null;
}

async function checkUniqueHeadRole(
  role: Role,
  departmentId: string | null,
  sectionId: string | null,
  excludeUserId?: string,
): Promise<string | null> {
  if (role === "DEPARTMENT_HEAD" && departmentId) {
    const existing = await prisma.user.findFirst({
      where: {
        departmentId,
        role: "DEPARTMENT_HEAD",
        isActive: true,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { fullName: true },
    });
    if (existing) {
      return `برای این اداره از قبل رئیس (${existing.fullName}) تعریف شده است. برای تغییر رئیس از صفحه ادارات اقدام کنید.`;
    }
  }
  if ((role === "SECTION_HEAD" || role === "DEPARTMENT_HEAD") && sectionId) {
    const existing = await prisma.user.findFirst({
      where: {
        sectionId,
        role: { in: ["SECTION_HEAD", "DEPARTMENT_HEAD"] },
        isActive: true,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { fullName: true },
    });
    if (existing) {
      return `برای این بخش از قبل مدیر بخش (${existing.fullName}) تعریف شده است. برای تغییر آن از صفحه بخش ها اقدام کنید.`;
    }
  }
  return null;
}

export async function createUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const personnelCode = toEn(text(formData, "personnelCode"));
  const fullName = text(formData, "fullName");
  const role = parseRole(text(formData, "role"));
  let departmentId = text(formData, "departmentId") || null;
  const sectionId = text(formData, "sectionId") || null;

  if (!personnelCode || !fullName) return { error: "کد پرسنلی و نام و نام خانوادگی الزامی است." };
  if (fullName.length > 80) return { error: "نام و نام خانوادگی نباید بیش از ۸۰ کاراکتر باشد." };
  if (!/^[0-9]{3,20}$/.test(personnelCode)) return { error: "کد پرسنلی باید فقط شامل رقم باشد." };
  if (!role) return { error: "نقش کاربر را انتخاب کنید." };
  if (role === "SPECIALIST" && !departmentId) return { error: "اداره کارشناس را انتخاب کنید." };
  if (role === "SPECIALIST" && !sectionId) return { error: "برای کارشناس، انتخاب بخش الزامی است." };

  if (sectionId) {
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) return { error: "بخش انتخاب شده معتبر نیست." };
    if (departmentId && section.departmentId !== departmentId) {
      return { error: "بخش انتخاب شده متعلق به این اداره نیست." };
    }
    departmentId = section.departmentId;
  }

  const headConflict = await checkUniqueHeadRole(role, departmentId, sectionId);
  if (headConflict) return { error: headConflict };

  try {
    await prisma.user.create({
      data: {
        personnelCode,
        fullName,
        role,
        departmentId,
        sectionId: sectionId || null,
        passwordHash: await hashPassword(DEFAULT_PASSWORD),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "کاربری با این کد پرسنلی وجود دارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "کاربر ایجاد شد. رمز عبور اولیه ۱۲۳۴۵۶ است." };
}

export async function updateUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await superuser();
  const id = text(formData, "id");
  const fullName = text(formData, "fullName");
  const role = parseRole(text(formData, "role"));
  let departmentId = text(formData, "departmentId") || null;
  const sectionId = text(formData, "sectionId") || null;
  const isActive = text(formData, "isActive") === "on";
  // Passwords are never trimmed: spaces are legitimate characters in them.
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!id || !fullName) return { error: "نام و نام خانوادگی الزامی است." };
  if (fullName.length > 80) return { error: "نام و نام خانوادگی نباید بیش از ۸۰ کاراکتر باشد." };
  if (!role) return { error: "نقش را انتخاب کنید." };
  if (role === "SPECIALIST" && (!departmentId || !sectionId)) {
    return { error: "برای کارشناس، انتخاب اداره و بخش الزامی است." };
  }
  if (id === admin.id && !isActive) return { error: "غیرفعال کردن حساب خودتان مجاز نیست." };
  const existingUser = await prisma.user.findUnique({
    where: { id },
    select: { personnelCode: true, role: true, isActive: true },
  });
  if (!existingUser) return { error: "کاربر یافت نشد." };

  if (newPassword) {
    const passwordError = validateNewPassword(newPassword, existingUser.personnelCode);
    if (passwordError) return { error: passwordError };
    if (newPassword !== confirmPassword) return { error: "تکرار رمز عبور جدید مطابقت ندارد." };
  }

  if (sectionId) {
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) return { error: "بخش انتخاب شده معتبر نیست." };
    if (departmentId && section.departmentId !== departmentId) {
      return { error: "بخش انتخاب شده متعلق به این اداره نیست." };
    }
    departmentId = section.departmentId;
  }

  if (isActive) {
    const headConflict = await checkUniqueHeadRole(role, departmentId, sectionId, id);
    if (headConflict) return { error: headConflict };
  }

  const shouldRevokeSessions =
    Boolean(newPassword) || !isActive || existingUser.role !== role;

  await prisma.user.update({
    where: { id },
    data: {
      fullName,
      role,
      departmentId,
      sectionId: sectionId || null,
      isActive,
      ...(shouldRevokeSessions ? { sessionVersion: { increment: 1 } } : {}),
      ...(newPassword ? { passwordHash: await hashPassword(newPassword) } : {}),
    },
  });
  revalidateAdmin();
  return { success: newPassword ? "تغییرات و رمز عبور ذخیره شد." : "تغییرات ذخیره شد." };
}

export async function resetPasswordAction(formData: FormData) {
  const admin = await superuser();
  const id = text(formData, "id");
  if (id === admin.id) return;

  await prisma.user.update({
    where: { id },
    data: {
      passwordHash: await hashPassword(DEFAULT_PASSWORD),
      sessionVersion: { increment: 1 },
    },
  });
  console.info("[admin] password reset", { targetUserId: id, byAdminId: admin.id });
  revalidatePath("/admin/users");
}

export async function deleteDepartmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const id = text(formData, "id");
  if (!id) return { error: "اداره مشخص نیست." };

  const department = await prisma.department.findUnique({
    where: { id },
    include: {
      _count: { select: { sections: true, users: true, tasks: true, schedules: true } },
    },
  });
  if (!department) return { error: "اداره مورد نظر یافت نشد." };

  if (department._count.sections > 0 || department._count.users > 0) {
    return {
      error:
        "این اداره دارای بخش یا کاربر است و قابل حذف نیست. می توانید آن را غیرفعال کنید.",
    };
  }
  if (department._count.tasks > 0 || department._count.schedules > 0) {
    return {
      error:
        "برای این اداره کار یا زمان بندی ثبت شده است و قابل حذف نیست. می توانید آن را غیرفعال کنید.",
    };
  }

  try {
    await prisma.department.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { error: "به دلیل وجود اطلاعات وابسته امکان حذف این اداره وجود ندارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "اداره حذف شد." };
}

export async function deleteSectionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const id = text(formData, "id");
  if (!id) return { error: "بخش مشخص نیست." };

  const section = await prisma.section.findUnique({
    where: { id },
    include: {
      _count: { select: { users: true, tasks: true, schedules: true } },
    },
  });
  if (!section) return { error: "بخش مورد نظر یافت نشد." };

  if (section._count.users > 0) {
    return {
      error:
        "این بخش دارای کاربر است و قابل حذف نیست. ابتدا کاربران بخش را منتقل کنید یا بخش را غیرفعال کنید.",
    };
  }
  if (section._count.tasks > 0 || section._count.schedules > 0) {
    return {
      error:
        "برای این بخش کار یا زمان بندی ثبت شده است و قابل حذف نیست. می توانید آن را غیرفعال کنید.",
    };
  }

  try {
    await prisma.section.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { error: "به دلیل وجود اطلاعات وابسته امکان حذف این بخش وجود ندارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "بخش حذف شد." };
}

export async function deleteUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await superuser();
  const id = text(formData, "id");
  if (!id) return { error: "کاربر مشخص نیست." };
  if (id === admin.id) return { error: "حذف حساب مدیر سیستم مجاز نیست." };

  const target = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          createdTasks: true,
          completedTasks: true,
          assignments: true,
          workLogs: true,
          attachments: true,
          schedules: true,
          scheduleAssignments: true,
        },
      },
    },
  });
  if (!target) return { error: "کاربر مورد نظر یافت نشد." };
  if (target.role === "SUPERUSER") return { error: "حذف حساب مدیر سیستم مجاز نیست." };

  const hasHistory =
    target._count.createdTasks > 0 ||
    target._count.completedTasks > 0 ||
    target._count.assignments > 0 ||
    target._count.workLogs > 0 ||
    target._count.attachments > 0 ||
    target._count.schedules > 0 ||
    target._count.scheduleAssignments > 0;

  if (hasHistory) {
    return {
      error:
        "این کاربر دارای سابقه کار، گزارش، پیوست یا زمان بندی است و قابل حذف نیست. برای قطع دسترسی از گزینه ویرایش، حساب را غیرفعال کنید.",
    };
  }

  try {
    await prisma.user.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { error: "به دلیل وجود سوابق مرتبط امکان حذف این کاربر وجود ندارد." };
    }
    throw error;
  }
  revalidateAdmin();
  return { success: "کاربر حذف شد." };
}
