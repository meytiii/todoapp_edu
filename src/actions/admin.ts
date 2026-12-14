"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, hashPassword } from "@/lib/auth";
import { toEn } from "@/lib/jalali";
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

  // Unassign any previous head from this department while preserving their role.
  await tx.user.updateMany({
    where: { departmentId, role: "DEPARTMENT_HEAD", id: { not: headUserId } },
    data: { departmentId: null, sectionId: null },
  });

  await tx.user.update({
    where: { id: headUserId },
    data: { departmentId, sectionId: null },
  });
}

async function assignSectionHead(
  tx: Prisma.TransactionClient,
  sectionId: string,
  departmentId: string,
  headUserId: string,
) {
  const candidate = await tx.user.findUnique({ where: { id: headUserId } });
  if (!candidate || !candidate.isActive || candidate.role !== "SECTION_HEAD") {
    throw new ActionValidationError("فقط کاربر با نقش کارشناس مسئول قابل انتخاب است.");
  }

  // Unassign any previous section head from this section while preserving their role.
  await tx.user.updateMany({
    where: { sectionId, role: "SECTION_HEAD", id: { not: headUserId } },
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
  const headUserId = text(formData, "headUserId");
  if (!id || !name) return { error: "نام اداره الزامی است." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.department.update({
        where: { id },
        data: { name, subtitle: text(formData, "subtitle") || null },
      });
      if (headUserId) {
        await assignDepartmentHead(tx, id, headUserId);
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

  try {
    await prisma.$transaction(async (tx) => {
      const previous = await tx.section.findUniqueOrThrow({
        where: { id },
        select: { departmentId: true },
      });
      await tx.section.update({ where: { id }, data: { name, departmentId } });
      if (previous.departmentId !== departmentId) {
        await tx.user.updateMany({
          where: { sectionId: id },
          data: { departmentId },
        });
      }
      if (headUserId) {
        await assignSectionHead(tx, id, departmentId, headUserId);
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
  if (role === "SECTION_HEAD" && sectionId) {
    const existing = await prisma.user.findFirst({
      where: {
        sectionId,
        role: "SECTION_HEAD",
        isActive: true,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { fullName: true },
    });
    if (existing) {
      return `برای این بخش از قبل کارشناس مسئول (${existing.fullName}) تعریف شده است. برای تغییر آن از صفحه بخش ها اقدام کنید.`;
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
  if (!/^[0-9]{3,20}$/.test(personnelCode)) return { error: "کد پرسنلی باید فقط شامل رقم باشد." };
  if (!role) return { error: "نقش کاربر را انتخاب کنید." };
  if (role === "SPECIALIST" && !departmentId) return { error: "اداره کارشناس را انتخاب کنید." };
  if (role === "SPECIALIST" && !sectionId) return { error: "برای کارشناس، انتخاب بخش الزامی است." };

  if (role !== "DEPARTMENT_HEAD" && sectionId) {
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
  if (!role) return { error: "نقش را انتخاب کنید." };
  if (role === "SPECIALIST" && (!departmentId || !sectionId)) {
    return { error: "برای کارشناس، انتخاب اداره و بخش الزامی است." };
  }
  if (id === admin.id && !isActive) return { error: "غیرفعال کردن حساب خودتان مجاز نیست." };
  if (newPassword) {
    if (newPassword.length < 6) return { error: "رمز عبور جدید باید حداقل ۶ کاراکتر باشد." };
    if (newPassword !== confirmPassword) return { error: "تکرار رمز عبور جدید مطابقت ندارد." };
  }

  if (role !== "DEPARTMENT_HEAD" && sectionId) {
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

  await prisma.user.update({
    where: { id },
    data: {
      fullName,
      role,
      departmentId,
      sectionId: sectionId || null,
      isActive,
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
    data: { passwordHash: await hashPassword(DEFAULT_PASSWORD) },
  });
  revalidatePath("/admin/users");
}
