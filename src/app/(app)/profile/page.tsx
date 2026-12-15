import { ROLE_LABELS, requireUser } from "@/lib/auth";
import { changePasswordAction, updateProfileAction } from "@/actions/auth";
import { ActionForm } from "@/components/action-form";
import { PasswordInput } from "@/components/password-input";
import { PageHeader, input, label } from "@/components/ui";
import { toFa } from "@/lib/jalali";

export const metadata = { title: "پروفایل" };

export default async function ProfilePage() {
  const user = await requireUser();

  const isSuperuser = user.role === "SUPERUSER";
  const rows = [
    ...(isSuperuser
      ? []
      : [
          { label: "نام و نام خانوادگی", value: user.fullName },
          { label: "کد پرسنلی", value: toFa(user.personnelCode) },
        ]),
    { label: "نقش", value: ROLE_LABELS[user.role] },
    { label: "اداره", value: user.departmentName ?? "—" },
    { label: "بخش", value: user.sectionName ?? "—" },
  ];

  return (
    <div>
      <PageHeader
        title="پروفایل کاربری"
        description={
          isSuperuser
            ? "مشخصات حساب و تغییر رمز عبور."
            : "مشاهده مشخصات حساب و تغییر رمز عبور."
        }
        bannerSrc="/images/profile.webp"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[8px] border border-line bg-surface p-5">
          <h2 className="mb-4 text-base font-bold text-text">مشخصات</h2>
          {isSuperuser ? (
            <ActionForm
              action={updateProfileAction}
              submitLabel="ذخیره مشخصات"
              className="mb-2 max-w-sm"
            >
              <div className="space-y-3">
                <div>
                  <label className={label} htmlFor="fullName">
                    نام و نام خانوادگی
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    defaultValue={user.fullName}
                    className={input}
                    required
                  />
                </div>
                <div>
                  <label className={label} htmlFor="personnelCode">
                    کد پرسنلی
                  </label>
                  <input
                    id="personnelCode"
                    name="personnelCode"
                    inputMode="numeric"
                    dir="ltr"
                    defaultValue={user.personnelCode}
                    className={`${input} text-left`}
                  />
                  <p className="mt-1 text-xs text-text/45">شناسه ورود شما به سامانه است.</p>
                </div>
              </div>
            </ActionForm>
          ) : null}
          <dl className="divide-y divide-line">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-sm text-text/55">{row.label}</dt>
                <dd className="text-sm font-medium text-text">{row.value}</dd>
              </div>
            ))}
          </dl>
          {!isSuperuser ? (
            <p className="mt-4 text-[0.8125rem] text-text/65">
              تغییر مشخصات حساب فقط توسط مدیر سیستم انجام می شود.
            </p>
          ) : null}
        </div>

        <div className="rounded-[8px] border border-line bg-surface p-5">
          <h2 className="mb-1 text-base font-bold text-text">تغییر رمز عبور</h2>
          <p className="mb-4 text-[0.8125rem] text-text/55">
            رمز عبور جدید باید حداقل ۶ کاراکتر باشد.
          </p>
          <ActionForm action={changePasswordAction} submitLabel="تغییر رمز عبور" className="max-w-sm">
            <div className="space-y-3">
              <div>
                <label className={label} htmlFor="currentPassword">
                  رمز عبور فعلی
                </label>
                <PasswordInput
                  id="currentPassword"
                  name="currentPassword"
                  autoComplete="current-password"
                  required
                />
              </div>
              <div>
                <label className={label} htmlFor="newPassword">
                  رمز عبور جدید
                </label>
                <PasswordInput
                  id="newPassword"
                  name="newPassword"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  showStrength
                />
              </div>
              <div>
                <label className={label} htmlFor="confirmPassword">
                  تکرار رمز عبور جدید
                </label>
                <PasswordInput
                  id="confirmPassword"
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}
