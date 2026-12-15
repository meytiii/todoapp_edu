import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLogoSrc } from "@/lib/logo";
import { loginAction } from "@/actions/auth";
import { ActionForm } from "@/components/action-form";
import { BrandMark } from "@/components/app-shell";
import { PasswordInput } from "@/components/password-input";
import { btn, input, label } from "@/components/ui";

export const metadata = { title: "ورود | برمک" };

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "SUPERUSER" ? "/admin/users" : "/dashboard");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 py-10 lg:items-start lg:bg-[url('/images/login_bg.webp')] lg:bg-cover lg:bg-center lg:bg-no-repeat lg:pr-[9%]">
      <div className="w-full max-w-[380px]">
        <div className="mb-5 flex flex-col items-center text-center">
          <BrandMark logoSrc={getLogoSrc()} />
          <h1 className="mt-4 text-[1.375rem] font-bold text-text">برمک</h1>
          <p className="mt-1 text-sm text-text/70">برنامه ریزی و مدیریت کارها</p>
          <p className="mt-0.5 text-[0.8125rem] text-text/50">اداره کل آموزش و پرورش استان همدان</p>
        </div>

        <div className="w-full rounded-[8px] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(23,23,23,0.04)]">
          <h2 className="text-lg font-bold text-text">ورود به سامانه</h2>
          <p className="mt-1 text-[0.8125rem] text-text/55">با کد پرسنلی و رمز عبور خود وارد شوید.</p>

          <ActionForm
            action={loginAction}
            submitLabel="ورود به سامانه"
            submitClassName={`${btn.primary} w-full`}
            className="mt-5"
          >
            <div className="space-y-4">
              <div>
                <label className={label} htmlFor="personnelCode">
                  کد پرسنلی
                </label>
                <input
                  id="personnelCode"
                  name="personnelCode"
                  inputMode="numeric"
                  autoComplete="username"
                  dir="ltr"
                  className={`${input} text-left`}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className={label} htmlFor="password">
                  رمز عبور
                </label>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>
          </ActionForm>
        </div>

        <p className="mt-5 text-center text-[0.8125rem] text-text/45">
          دسترسی فقط از شبکه داخلی سازمان. در صورت فراموشی رمز با مدیر سیستم تماس بگیرید.
        </p>
      </div>
    </div>
  );
}
