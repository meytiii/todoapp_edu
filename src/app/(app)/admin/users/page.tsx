import { prisma } from "@/lib/prisma";
import { ROLE_LABELS, requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import {
  createUserAction,
  deleteUserAction,
  resetPasswordAction,
  updateUserAction,
} from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton, DeleteButton } from "@/components/confirm-button";
import { EditDialog } from "@/components/edit-dialog";
import { PasswordInput } from "@/components/password-input";
import { Select, type SelectOption } from "@/components/select";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";
import { Building2, Layers, UserCircle } from "lucide-react";
import type { Role } from "@prisma/client";

export const metadata = { title: "کاربران | مدیر سیستم" };

const ROLE_OPTIONS: SelectOption[] = [
  {
    value: "DEPARTMENT_HEAD",
    label: ROLE_LABELS.DEPARTMENT_HEAD,
    icon: <Building2 size={13} />,
    tone: "ink",
  },
  { value: "SECTION_HEAD", label: ROLE_LABELS.SECTION_HEAD, icon: <Layers size={13} />, tone: "gold" },
  {
    value: "SPECIALIST",
    label: ROLE_LABELS.SPECIALIST,
    icon: <UserCircle size={13} />,
    tone: "muted",
  },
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
    <Select
      id={idPrefix}
      name="sectionId"
      defaultValue={selected ?? ""}
      options={[
        { value: "", label: "بدون بخش" },
        ...departments.flatMap((department) =>
          department.sections.map((section) => ({
            value: section.id,
            label: section.name,
            description: department.name,
          })),
        ),
      ]}
    />
  );
}

export default async function UsersPage() {
  await requireRole("SUPERUSER");
  const [users, departments] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      include: {
        department: true,
        section: true,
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
        bannerSrc="/images/users_management.webp"
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-base font-bold text-text">ایجاد کاربر جدید</h2>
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
              <Select id="new-role" name="role" defaultValue="SPECIALIST" options={ROLE_OPTIONS} />
            </div>
            <div>
              <label className={label} htmlFor="new-department">
                اداره
              </label>
              <Select
                id="new-department"
                name="departmentId"
                options={[
                  { value: "", label: "بدون اداره" },
                  ...departments.map((department) => ({ value: department.id, label: department.name })),
                ]}
              />
              <p className="mt-1 text-[0.8125rem] text-text/50">برای کارشناس الزامی است؛ برای رئیس اداره می تواند در صفحه ادارات تعیین شود.</p>
            </div>
            <div>
              <label className={label} htmlFor="new-section">
                بخش
              </label>
              <SectionOptions departments={departments} idPrefix="new-section" />
              <p className="mt-1 text-[0.8125rem] text-text/50">برای کارشناس الزامی است؛ برای کارشناس مسئول می تواند در صفحه بخش ها تعیین شود.</p>
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام", "کد پرسنلی", "نقش", "اداره", "بخش", "وضعیت", "عملیات"]}>
        {users.length === 0 ? (
          <tr>
            <td colSpan={7} className="px-4 py-10 text-center text-sm text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          users.map((user) => {
            const hasHistory =
              user._count.createdTasks > 0 ||
              user._count.completedTasks > 0 ||
              user._count.assignments > 0 ||
              user._count.workLogs > 0 ||
              user._count.attachments > 0 ||
              user._count.schedules > 0 ||
              user._count.scheduleAssignments > 0;
            const blockedReason = hasHistory
              ? "این کاربر دارای سابقه کار، گزارش، پیوست یا زمان بندی است و قابل حذف نیست. برای قطع دسترسی از دکمه ویرایش، تیک «حساب فعال است» را بردارید."
              : undefined;
            return (
              <tr key={user.id} className="align-top hover:bg-[#FBF9F5]">
              <td className="px-4 py-3 text-sm font-medium text-text">{user.fullName}</td>
              <td className="px-4 py-3 text-sm text-text/70" dir="ltr">
                {toFa(user.personnelCode)}
              </td>
              <td className="px-4 py-3 text-sm text-text">{ROLE_LABELS[user.role]}</td>
              <td className="px-4 py-3 text-sm text-text/60">{user.department?.name ?? "—"}</td>
              <td className="px-4 py-3 text-sm text-text/60">{user.section?.name ?? "—"}</td>
              <td className="px-4 py-3">
                {user.isActive ? (
                  <span className="inline-flex h-[24px] items-center rounded-full bg-ink px-2.5 text-[0.8125rem] text-white">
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
                        title="بازنشانی رمز عبور"
                        confirmLabel="بازنشانی رمز"
                        message={`رمز عبور «${user.fullName}» به ۱۲۳۴۵۶ بازنشانی شود؟`}
                      >
                        بازنشانی رمز
                      </ConfirmButton>
                    </form>
                  ) : null}
                  {user.role !== "SUPERUSER" ? (
                    <EditDialog title={`ویرایش ${user.fullName}`}>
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
                              <Select
                                id={`role-${user.id}`}
                                name="role"
                                defaultValue={user.role}
                                options={ROLE_OPTIONS}
                              />
                            </div>
                            <div>
                              <label className={label} htmlFor={`department-${user.id}`}>
                                اداره
                              </label>
                              <Select
                                id={`department-${user.id}`}
                                name="departmentId"
                                defaultValue={user.departmentId ?? ""}
                                options={[
                                  { value: "", label: "بدون اداره" },
                                  ...departments.map((department) => ({
                                    value: department.id,
                                    label: department.name,
                                  })),
                                ]}
                              />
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
                          <label className="flex items-center gap-2 text-sm text-text">
                            <input type="checkbox" name="isActive" defaultChecked={user.isActive} />
                            حساب فعال است
                          </label>
                          <div className="border-t border-line pt-3">
                            <p className="mb-2 text-[0.8125rem] text-text/50">
                              برای تغییر رمز عبور (حداقل ۸ کاراکتر)، هر دو کادر را پر کنید. اگر خالی بماند رمز فعلی تغییر نمی
                              کند.
                            </p>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <label className={label} htmlFor={`newPassword-${user.id}`}>
                                  رمز عبور جدید
                                </label>
                                <PasswordInput
                                  id={`newPassword-${user.id}`}
                                  name="newPassword"
                                  autoComplete="new-password"
                                  minLength={8}
                                  showStrength
                                />
                              </div>
                              <div>
                                <label className={label} htmlFor={`confirmPassword-${user.id}`}>
                                  تکرار رمز عبور جدید
                                </label>
                                <PasswordInput
                                  id={`confirmPassword-${user.id}`}
                                  name="confirmPassword"
                                  autoComplete="new-password"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </ActionForm>
                    </EditDialog>
                  ) : null}
                  {user.role !== "SUPERUSER" ? (
                    <DeleteButton
                      id={user.id}
                      action={deleteUserAction}
                      title={`حذف ${user.fullName}`}
                      message={`حساب کاربری «${user.fullName}» برای همیشه حذف شود؟`}
                      blockedReason={blockedReason}
                    />
                  ) : null}
                </div>
              </td>
            </tr>
            );
          })
        )}
      </Table>
    </div>
  );
}
