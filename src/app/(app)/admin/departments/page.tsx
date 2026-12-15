import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import {
  createDepartmentAction,
  deleteDepartmentAction,
  toggleDepartmentAction,
  updateDepartmentAction,
} from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { DeleteButton } from "@/components/confirm-button";
import { EditDialog } from "@/components/edit-dialog";
import { Select } from "@/components/select";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";

export const metadata = { title: "ادارات | مدیر سیستم" };

export default async function DepartmentsPage() {
  await requireRole("SUPERUSER");
  const [departments, users] = await Promise.all([
    prisma.department.findMany({
      orderBy: { name: "asc" },
      include: {
        users: {
          where: { role: "DEPARTMENT_HEAD", isActive: true },
          select: { id: true, fullName: true },
          take: 1,
        },
        _count: { select: { sections: true, users: true, tasks: true, schedules: true } },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, role: "DEPARTMENT_HEAD" },
      include: { department: { select: { name: true } } },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const toHeadOption = (user: (typeof users)[number]) => ({
    value: user.id,
    label: user.fullName,
    description: user.department ? `اداره فعلی: ${user.department.name}` : "بدون اداره",
  });
  const availableHeadOptions = users.filter((user) => !user.departmentId).map(toHeadOption);
  const emptyHeadMessage =
    availableHeadOptions.length === 0 ? "رئیس اداره بدون سمت یافت نشد." : "موردی یافت نشد.";

  return (
    <div>
      <PageHeader
        title="ادارات"
        description="هر اداره شامل چند بخش و کاربر است و توسط یک رئیس اداره مدیریت می شود. غیرفعال کردن اداره، دسترسی کاربران آن را می بندد."
        bannerSrc="/images/departments.webp"
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-base font-bold text-text">ثبت اداره جدید</h2>
        <ActionForm action={createDepartmentAction} submitLabel="ثبت اداره" className="max-w-3xl">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={label} htmlFor="name">
                نام اداره <span className="text-gold">*</span>
              </label>
              <input id="name" name="name" className={input} required placeholder="اداره حراست" />
            </div>
            <div>
              <label className={label} htmlFor="subtitle">
                نام سازمان
              </label>
              <input id="subtitle" name="subtitle" className={input} placeholder="اداره کل آموزش و پرورش استان همدان" />
            </div>
            <div>
              <label className={label} htmlFor="department-head">
                رئیس اداره
              </label>
              <Select
                id="department-head"
                name="headUserId"
                searchable
                searchPlaceholder="جستجوی نام رئیس اداره..."
                emptyMessage={emptyHeadMessage}
                placeholder="انتخاب رئیس اداره"
                options={[
                  { value: "", label: "انتخاب نشده (بعدا تعیین شود)" },
                  ...availableHeadOptions,
                ]}
              />
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام اداره", "سازمان", "رئیس اداره", "بخش ها", "کاربران", "وضعیت", "عملیات"]}>
        {departments.length === 0 ? (
          <tr>
            <td colSpan={7} className="px-4 py-10 text-center text-sm text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          departments.map((department) => {
            const currentHead = department.users[0] ?? null;
            const blockedReason =
              department._count.sections > 0 || department._count.users > 0
                ? `این اداره دارای ${toFa(department._count.sections)} بخش و ${toFa(department._count.users)} کاربر است و قابل حذف نیست. می توانید آن را غیرفعال کنید.`
                : department._count.tasks > 0 || department._count.schedules > 0
                  ? `برای این اداره ${toFa(department._count.tasks)} کار و ${toFa(department._count.schedules)} زمان بندی ثبت شده است و قابل حذف نیست. می توانید آن را غیرفعال کنید.`
                  : undefined;
            return (
              <tr key={department.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3 text-sm font-medium text-text">{department.name}</td>
                <td className="px-4 py-3 text-sm text-text/60">{department.subtitle ?? "—"}</td>
                <td className="px-4 py-3 text-sm text-text">
                  {currentHead ? currentHead.fullName : <NeutralBadge>تعیین نشده</NeutralBadge>}
                </td>
                <td className="px-4 py-3 text-sm text-text">{toFa(department._count.sections)}</td>
                <td className="px-4 py-3 text-sm text-text">{toFa(department._count.users)}</td>
                <td className="px-4 py-3">
                  {department.isActive ? (
                    <span className="inline-flex h-[24px] items-center rounded-full bg-ink px-2.5 text-[0.8125rem] text-white">
                      فعال
                    </span>
                  ) : (
                    <NeutralBadge>غیرفعال</NeutralBadge>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="relative flex items-center gap-2">
                    <form action={toggleDepartmentAction}>
                      <input type="hidden" name="id" value={department.id} />
                      <button type="submit" className={btn.small}>
                        {department.isActive ? "غیرفعال کردن" : "فعال کردن"}
                      </button>
                    </form>
                    <EditDialog title={`ویرایش ${department.name}`}>
                      <ActionForm action={updateDepartmentAction} submitLabel="ذخیره تغییرات">
                        <input type="hidden" name="id" value={department.id} />
                        <div className="space-y-3">
                          <div>
                            <label className={label} htmlFor={`name-${department.id}`}>
                              نام اداره
                            </label>
                            <input
                              id={`name-${department.id}`}
                              name="name"
                              defaultValue={department.name}
                              className={input}
                              required
                            />
                          </div>
                          <div>
                            <label className={label} htmlFor={`subtitle-${department.id}`}>
                              نام سازمان
                            </label>
                            <input
                              id={`subtitle-${department.id}`}
                              name="subtitle"
                              defaultValue={department.subtitle ?? ""}
                              className={input}
                            />
                          </div>
                          <div>
                            <label className={label} htmlFor={`head-${department.id}`}>
                              رئیس اداره
                            </label>
                            <Select
                              id={`head-${department.id}`}
                              name="headUserId"
                              defaultValue={currentHead?.id ?? ""}
                              searchable
                              searchPlaceholder="جستجوی نام رئیس اداره..."
                              emptyMessage={emptyHeadMessage}
                              placeholder="انتخاب رئیس اداره"
                              options={[
                                { value: "", label: "انتخاب نشده (حذف رئیس اداره)" },
                                ...(currentHead
                                  ? [
                                      {
                                        value: currentHead.id,
                                        label: currentHead.fullName,
                                        description: `اداره فعلی: ${department.name}`,
                                      },
                                    ]
                                  : []),
                                ...availableHeadOptions,
                              ]}
                            />
                          </div>
                        </div>
                      </ActionForm>
                    </EditDialog>
                    <DeleteButton
                      id={department.id}
                      action={deleteDepartmentAction}
                      title={`حذف ${department.name}`}
                      message={`اداره «${department.name}» برای همیشه حذف شود؟`}
                      blockedReason={blockedReason}
                    />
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
