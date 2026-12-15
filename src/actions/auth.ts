"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  destroySession,
  hashPassword,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { toEn, toFa } from "@/lib/jalali";
import { validateNewPassword } from "@/lib/password-policy";
import { checkLoginRateLimit, clearLoginFailures, recordLoginFailure } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/types";

async function clientIp(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = hdrs.get("x-real-ip")?.trim();
  return forwarded || realIp || "local";
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const personnelCode = toEn(String(formData.get("personnelCode") ?? "")).trim();
  const password = String(formData.get("password") ?? "");

  if (!personnelCode || !password) {
    return { error: "کد پرسنلی و رمز عبور را وارد کنید." };
  }

  const ip = await clientIp();
  const waitMinutes = checkLoginRateLimit(ip, personnelCode);
  if (waitMinutes !== null) {
    console.warn("[auth] login rate-limited", { ip, personnelCode });
    return {
      error: `تعداد تلاش های ناموفق زیاد بوده است. ${toFa(waitMinutes)} دقیقه دیگر دوباره تلاش کنید.`,
    };
  }

  const user = await prisma.user.findUnique({
    where: { personnelCode },
    include: { department: { select: { isActive: true } } },
  });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    recordLoginFailure(ip, personnelCode);
    console.warn("[auth] failed login attempt", { ip, personnelCode });
    return { error: "کد پرسنلی یا رمز عبور نادرست است." };
  }
  if (!user.isActive) {
    return { error: "حساب کاربری شما غیرفعال است. با مدیر سیستم تماس بگیرید." };
  }
  if (user.role !== "SUPERUSER" && user.department && !user.department.isActive) {
    return { error: "اداره شما در حال حاضر غیرفعال است. با مدیر سیستم تماس بگیرید." };
  }

  clearLoginFailures(ip, personnelCode);
  await createSession(user.id, user.sessionVersion);
  redirect(user.role === "SUPERUSER" ? "/admin/users" : "/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  if (user.role !== "SUPERUSER") {
    return { error: "فقط مدیر سیستم امکان ویرایش مشخصات را دارد." };
  }

  const fullName = String(formData.get("fullName") ?? "").trim();
  const personnelCode = toEn(String(formData.get("personnelCode") ?? "")).trim();

  if (!fullName) return { error: "نام و نام خانوادگی الزامی است." };
  if (fullName.length > 80) return { error: "نام و نام خانوادگی نباید بیش از ۸۰ کاراکتر باشد." };

  // Only the superuser has no manager above them, so only they may rewrite their own login id.
  const data: { fullName: string; personnelCode?: string } = { fullName };
  if (personnelCode) {
    if (!/^\d{3,20}$/.test(personnelCode)) {
      return { error: "کد پرسنلی باید عددی و بین ۳ تا ۲۰ رقم باشد." };
    }
    data.personnelCode = personnelCode;
  }

  try {
    await prisma.user.update({ where: { id: user.id }, data });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "این کد پرسنلی قبلا برای کاربر دیگری ثبت شده است." };
    }
    throw error;
  }
  revalidatePath("/", "layout"); // the sidebar shows the name and the code
  return { success: "مشخصات شما ذخیره شد." };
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
  const passwordError = validateNewPassword(next, record.personnelCode);
  if (passwordError) return { error: passwordError };
  if (next !== confirm) return { error: "تکرار رمز عبور جدید مطابقت ندارد." };

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(next),
      sessionVersion: { increment: 1 },
    },
    select: { sessionVersion: true },
  });
  await createSession(user.id, updated.sessionVersion);
  console.info("[auth] password changed", { userId: user.id });
  return { success: "رمز عبور با موفقیت تغییر کرد." };
}
