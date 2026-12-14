"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, hashPassword } from "@/lib/auth";
import { toEn } from "@/lib/jalali";
import type { ActionState } from "@/lib/types";

const DEFAULT_PASSWORD = "123456";
const ASSIGNABLE_ROLES: Role[] = ["DEPARTMENT_HEAD", "SECTION_HEAD", "SPECIALIST"];

async function superuser() {
  return requireRole("SUPERUSER");
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function createDepartmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const name = text(formData, "name");
  const subtitle = text(formData, "subtitle");
  if (!name) return { error: "نام اداره الزامی است." };

  try {
    await prisma.department.create({ data: { name, subtitle: subtitle || null } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "اداره ای با این نام وجود دارد." };
    }
    throw error;
  }
  revalidatePath("/admin/departments");
  return { success: "اداره ثبت شد." };
}

export async function updateDepartmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const id = text(formData, "id");
  const name = text(formData, "name");
  if (!id || !name) return { error: "نام اداره الزامی است." };

  try {
    await prisma.department.update({
      where: { id },
      data: { name, subtitle: text(formData, "subtitle") || null },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "اداره ای با این نام وجود دارد." };
    }
    throw error;
  }
  revalidatePath("/admin/departments");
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
  revalidatePath("/admin/departments");
}

export async function createSectionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const name = text(formData, "name");
  const departmentId = text(formData, "departmentId");
  if (!name || !departmentId) return { error: "نام بخش و اداره الزامی است." };

  try {
    await prisma.section.create({ data: { name, departmentId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "این بخش در اداره انتخاب شده وجود دارد." };
    }
    throw error;
  }
  revalidatePath("/admin/sections");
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
  if (!id || !name || !departmentId) return { error: "نام بخش و اداره الزامی است." };

  try {
    await prisma.section.update({ where: { id }, data: { name, departmentId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "این بخش در اداره انتخاب شده وجود دارد." };
    }
    throw error;
  }
  revalidatePath("/admin/sections");
  return { success: "تغییرات ذخیره شد." };
}

export async function toggleSectionAction(formData: FormData) {
  await superuser();
  const id = text(formData, "id");
  const section = await prisma.section.findUniqueOrThrow({ where: { id } });
  await prisma.section.update({ where: { id }, data: { isActive: !section.isActive } });
  revalidatePath("/admin/sections");
}

function parseRole(value: string): Role | null {
  return ASSIGNABLE_ROLES.includes(value as Role) ? (value as Role) : null;
}

export async function createUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await superuser();
  const personnelCode = toEn(text(formData, "personnelCode"));
  const fullName = text(formData, "fullName");
  const role = parseRole(text(formData, "role"));
  const departmentId = text(formData, "departmentId");
  const sectionId = text(formData, "sectionId");

  if (!personnelCode || !fullName) return { error: "کد پرسنلی و نام و نام خانوادگی الزامی است." };
  if (!/^[0-9]{3,20}$/.test(personnelCode)) return { error: "کد پرسنلی باید فقط شامل رقم باشد." };
  if (!role) return { error: "نقش کاربر را انتخاب کنید." };
  if (!departmentId) return { error: "اداره کاربر را انتخاب کنید." };
  if (role === "SPECIALIST" && !sectionId) return { error: "برای کارشناس، انتخاب بخش الزامی است." };
  if (role === "SECTION_HEAD" && !sectionId) {
    return { error: "برای کارشناس مسئول، انتخاب بخش الزامی است." };
  }

  if (sectionId) {
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section || section.departmentId !== departmentId) {
      return { error: "بخش انتخاب شده متعلق به این اداره نیست." };
    }
  }

  try {
    await prisma.user.create({
      data: {
        personnelCode,
        fullName,
        role,
        departmentId,
        sectionId: role === "DEPARTMENT_HEAD" ? null : sectionId,
        passwordHash: await hashPassword(DEFAULT_PASSWORD),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "کاربری با این کد پرسنلی وجود دارد." };
    }
    throw error;
  }
  revalidatePath("/admin/users");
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
  const departmentId = text(formData, "departmentId");
  const sectionId = text(formData, "sectionId");
  const isActive = text(formData, "isActive") === "on";
  // Passwords are never trimmed: spaces are legitimate characters in them.
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!id || !fullName) return { error: "نام و نام خانوادگی الزامی است." };
  if (!role || !departmentId) return { error: "نقش و اداره را انتخاب کنید." };
  if (role !== "DEPARTMENT_HEAD" && !sectionId) return { error: "بخش را انتخاب کنید." };
  if (id === admin.id && !isActive) return { error: "غیرفعال کردن حساب خودتان مجاز نیست." };
  if (newPassword) {
    if (newPassword.length < 6) return { error: "رمز عبور جدید باید حداقل ۶ کاراکتر باشد." };
    if (newPassword !== confirmPassword) return { error: "تکرار رمز عبور جدید مطابقت ندارد." };
  }

  if (sectionId) {
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section || section.departmentId !== departmentId) {
      return { error: "بخش انتخاب شده متعلق به این اداره نیست." };
    }
  }

  await prisma.user.update({
    where: { id },
    data: {
      fullName,
      role,
      departmentId,
      sectionId: role === "DEPARTMENT_HEAD" ? null : sectionId,
      isActive,
      ...(newPassword ? { passwordHash: await hashPassword(newPassword) } : {}),
    },
  });
  revalidatePath("/admin/users");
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
