"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  destroySession,
  hashPassword,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { toEn } from "@/lib/jalali";
import type { ActionState } from "@/lib/types";

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const personnelCode = toEn(String(formData.get("personnelCode") ?? "")).trim();
  const password = String(formData.get("password") ?? "");

  if (!personnelCode || !password) {
    return { error: "کد پرسنلی و رمز عبور را وارد کنید." };
  }

  const user = await prisma.user.findUnique({ where: { personnelCode } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "کد پرسنلی یا رمز عبور نادرست است." };
  }
  if (!user.isActive) {
    return { error: "حساب کاربری شما غیرفعال است. با مدیر سیستم تماس بگیرید." };
  }

  await createSession(user.id);
  redirect(user.role === "SUPERUSER" ? "/admin/users" : "/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(current, record.passwordHash))) {
    return { error: "رمز عبور فعلی نادرست است." };
  }
  if (next.length < 6) return { error: "رمز عبور جدید باید حداقل ۶ کاراکتر باشد." };
  if (next !== confirm) return { error: "تکرار رمز عبور جدید مطابقت ندارد." };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next) },
  });
  return { success: "رمز عبور با موفقیت تغییر کرد." };
}
