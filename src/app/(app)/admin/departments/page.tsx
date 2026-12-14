import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import { createDepartmentAction, toggleDepartmentAction, updateDepartmentAction } from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";

export const metadata = { title: "ادارات | مدیر سیستم" };

export default async function DepartmentsPage() {
  await requireRole("SUPERUSER");
  const departments = await prisma.department.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { sections: true, users: true } } },
  });

  return (
    <div>
      <PageHeader
        title="ادارات"
        description="هر اداره شامل چند بخش و کاربر است. غیرفعال کردن اداره، دسترسی کاربران آن را می بندد."
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-[14px] font-bold text-text">ثبت اداره جدید</h2>
        <ActionForm action={createDepartmentAction} submitLabel="ثبت اداره" className="max-w-xl">
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>
        </ActionForm>
      </div>

      <Table head={["نام اداره", "سازمان", "بخش ها", "کاربران", "وضعیت", "عملیات"]}>
        {departments.length === 0 ? (
          <tr>
            <td colSpan={6} className="px-4 py-10 text-center text-[13px] text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          departments.map((department) => (
            <tr key={department.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3 text-[13px] font-medium text-text">{department.name}</td>
                <td className="px-4 py-3 text-[13px] text-text/60">{department.subtitle ?? "—"}</td>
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
                    <details className="inline-block">
                      <summary className={`${btn.small} cursor-pointer list-none`}>ویرایش</summary>
                      <div className="absolute left-0 z-10 mt-2 w-[420px] rounded-[8px] border border-line bg-surface p-4 shadow-sm">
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
                          </div>
                        </ActionForm>
                      </div>
                    </details>
                  </div>
                </td>
            </tr>
          ))
        )}
      </Table>
    </div>
  );
}
