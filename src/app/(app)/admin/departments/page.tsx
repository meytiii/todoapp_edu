import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import { createDepartmentAction, toggleDepartmentAction, updateDepartmentAction } from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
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
        _count: { select: { sections: true, users: true } },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, role: "DEPARTMENT_HEAD" },
      include: { department: { select: { name: true } } },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const userOptions = users.map((user) => ({
    value: user.id,
    label: user.fullName,
    description: user.department ? `اداره فعلی: ${user.department.name}` : "بدون اداره",
  }));
  const emptyHeadMessage =
    users.length === 0 ? "کاربری با نقش رئیس اداره ثبت نشده است." : "موردی یافت نشد.";

  return (
    <div>
      <PageHeader
        title="ادارات"
        description="هر اداره شامل چند بخش و کاربر است و توسط یک رئیس اداره مدیریت می شود. غیرفعال کردن اداره، دسترسی کاربران آن را می بندد."
        bannerSrc="/images/departments.webp"
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-[14px] font-bold text-text">ثبت اداره جدید</h2>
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
                  ...userOptions,
                ]}
              />
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام اداره", "سازمان", "رئیس اداره", "بخش ها", "کاربران", "وضعیت", "عملیات"]}>
        {departments.length === 0 ? (
          <tr>
            <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          departments.map((department) => {
            const currentHead = department.users[0] ?? null;
            return (
              <tr key={department.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3 text-[13px] font-medium text-text">{department.name}</td>
                <td className="px-4 py-3 text-[13px] text-text/60">{department.subtitle ?? "—"}</td>
                <td className="px-4 py-3 text-[13px] text-text">
                  {currentHead ? currentHead.fullName : <NeutralBadge>تعیین نشده</NeutralBadge>}
                </td>
                <td className="px-4 py-3 text-[13px] text-text">{toFa(department._count.sections)}</td>
                <td className="px-4 py-3 text-[13px] text-text">{toFa(department._count.users)}</td>
                <td className="px-4 py-3">
                  {department.isActive ? (
                    <span className="inline-flex h-[22px] items-center rounded-full bg-ink px-2 text-[12px] text-white">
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
                              options={
                                currentHead
                                  ? userOptions
                                  : [{ value: "", label: "انتخاب نشده" }, ...userOptions]
                              }
                            />
                          </div>
                        </div>
                      </ActionForm>
                    </EditDialog>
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
