import { prisma } from "@/lib/prisma";
import { ROLE_LABELS, requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import {
  createUserAction,
  resetPasswordAction,
  updateUserAction,
} from "@/actions/admin";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";
import type { Role } from "@prisma/client";

export const metadata = { title: "کاربران | مدیر سیستم" };

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "DEPARTMENT_HEAD", label: ROLE_LABELS.DEPARTMENT_HEAD },
  { value: "SECTION_HEAD", label: ROLE_LABELS.SECTION_HEAD },
  { value: "SPECIALIST", label: ROLE_LABELS.SPECIALIST },
];

function SectionOptions({
  departments,
  selected,
  idPrefix,
}: {
  departments: { id: string; name: string; sections: { id: string; name: string }[] }[];
  selected?: string | null;
  idPrefix: string;
}) {
  return (
    <select id={idPrefix} name="sectionId" className={input} defaultValue={selected ?? ""}>
      <option value="">بدون بخش</option>
      {departments.map((department) => (
        <optgroup key={department.id} label={department.name}>
          {department.sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export default async function UsersPage() {
  await requireRole("SUPERUSER");
  const [users, departments] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      include: { department: true, section: true },
    }),
    prisma.department.findMany({
      orderBy: { name: "asc" },
      include: { sections: { orderBy: { name: "asc" } } },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="کاربران"
        description="ایجاد و ویرایش حساب های کاربری. رمز عبور اولیه هر کاربر جدید ۱۲۳۴۵۶ است."
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-[14px] font-bold text-text">ایجاد کاربر جدید</h2>
        <ActionForm action={createUserAction} submitLabel="ایجاد کاربر">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={label} htmlFor="new-code">
                کد پرسنلی <span className="text-gold">*</span>
              </label>
              <input id="new-code" name="personnelCode" inputMode="numeric" dir="ltr" className={`${input} text-left`} required />
            </div>
            <div>
              <label className={label} htmlFor="new-name">
                نام و نام خانوادگی <span className="text-gold">*</span>
              </label>
              <input id="new-name" name="fullName" className={input} required />
            </div>
            <div>
              <label className={label} htmlFor="new-role">
                نقش <span className="text-gold">*</span>
              </label>
              <select id="new-role" name="role" className={input} required defaultValue="SPECIALIST">
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="new-department">
                اداره <span className="text-gold">*</span>
              </label>
              <select id="new-department" name="departmentId" className={input} required defaultValue="">
                <option value="">انتخاب اداره</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="new-section">
                بخش
              </label>
              <SectionOptions departments={departments} idPrefix="new-section" />
              <p className="mt-1 text-[12px] text-text/50">برای کارشناس و کارشناس مسئول الزامی است.</p>
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام", "کد پرسنلی", "نقش", "اداره", "بخش", "وضعیت", "عملیات"]}>
        {users.length === 0 ? (
          <tr>
            <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          users.map((user) => (
            <tr key={user.id} className="align-top hover:bg-[#FBF9F5]">
              <td className="px-4 py-3 text-[13px] font-medium text-text">{user.fullName}</td>
              <td className="px-4 py-3 text-[13px] text-text/70" dir="ltr">
                {toFa(user.personnelCode)}
              </td>
              <td className="px-4 py-3 text-[13px] text-text">{ROLE_LABELS[user.role]}</td>
              <td className="px-4 py-3 text-[13px] text-text/60">{user.department?.name ?? "—"}</td>
              <td className="px-4 py-3 text-[13px] text-text/60">{user.section?.name ?? "—"}</td>
              <td className="px-4 py-3">
                {user.isActive ? (
                  <span className="inline-flex h-[22px] items-center rounded-full bg-ink px-2 text-[12px] text-white">
                    فعال
                  </span>
                ) : (
                  <NeutralBadge>غیرفعال</NeutralBadge>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="relative flex items-center gap-2">
                  {user.role !== "SUPERUSER" ? (
                    <form action={resetPasswordAction}>
                      <input type="hidden" name="id" value={user.id} />
                      <ConfirmButton
                        className={btn.small}
                        message={`رمز عبور «${user.fullName}» به ۱۲۳۴۵۶ بازنشانی شود؟`}
                      >
                        بازنشانی رمز
                      </ConfirmButton>
                    </form>
                  ) : null}
                  {user.role !== "SUPERUSER" ? (
                  <details className="inline-block">
                    <summary className={`${btn.small} cursor-pointer list-none`}>ویرایش</summary>
                    <div className="absolute left-0 z-10 mt-2 w-[440px] rounded-[8px] border border-line bg-surface p-4 shadow-sm">
                      <ActionForm action={updateUserAction} submitLabel="ذخیره تغییرات">
                        <input type="hidden" name="id" value={user.id} />
                        <div className="space-y-3">
                          <div>
                            <label className={label} htmlFor={`name-${user.id}`}>
                              نام و نام خانوادگی
                            </label>
                            <input
                              id={`name-${user.id}`}
                              name="fullName"
                              defaultValue={user.fullName}
                              className={input}
                              required
                            />
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className={label} htmlFor={`role-${user.id}`}>
                                نقش
                              </label>
                              <select
                                id={`role-${user.id}`}
                                name="role"
                                defaultValue={user.role}
                                className={input}
                              >
                                {ROLE_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className={label} htmlFor={`department-${user.id}`}>
                                اداره
                              </label>
                              <select
                                id={`department-${user.id}`}
                                name="departmentId"
                                defaultValue={user.departmentId ?? ""}
                                className={input}
                                required
                              >
                                <option value="">انتخاب اداره</option>
                                {departments.map((department) => (
                                  <option key={department.id} value={department.id}>
                                    {department.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className={label} htmlFor={`section-${user.id}`}>
                              بخش
                            </label>
                            <SectionOptions
                              departments={departments}
                              selected={user.sectionId}
                              idPrefix={`section-${user.id}`}
                            />
                          </div>
                          <label className="flex items-center gap-2 text-[13px] text-text">
                            <input type="checkbox" name="isActive" defaultChecked={user.isActive} />
                            حساب فعال است
                          </label>
                        </div>
                      </ActionForm>
                    </div>
                  </details>
                  ) : null}
                </div>
              </td>
            </tr>
          ))
        )}
      </Table>
    </div>
  );
}
