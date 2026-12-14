import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import { createSectionAction, toggleSectionAction, updateSectionAction } from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";

export const metadata = { title: "بخش ها | مدیر سیستم" };

export default async function SectionsPage() {
  await requireRole("SUPERUSER");
  const [sections, departments] = await Promise.all([
    prisma.section.findMany({
      orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
      include: { department: true, _count: { select: { users: true } } },
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div>
      <PageHeader
        title="بخش ها"
        description="هر بخش زیرمجموعه یک اداره است و کاربران به بخش اختصاص می یابند."
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-[14px] font-bold text-text">ثبت بخش جدید</h2>
        <ActionForm action={createSectionAction} submitLabel="ثبت بخش" className="max-w-xl">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="section-name">
                نام بخش <span className="text-gold">*</span>
              </label>
              <input id="section-name" name="name" className={input} required placeholder="حفاظت فیزیکی و پدافند غیرعامل" />
            </div>
            <div>
              <label className={label} htmlFor="section-department">
                اداره <span className="text-gold">*</span>
              </label>
              <select id="section-department" name="departmentId" className={input} required>
                <option value="">انتخاب اداره</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام بخش", "اداره", "کاربران", "وضعیت", "عملیات"]}>
        {sections.length === 0 ? (
          <tr>
            <td colSpan={5} className="px-4 py-10 text-center text-[13px] text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          sections.map((section) => (
            <tr key={section.id} className="hover:bg-[#FBF9F5]">
              <td className="px-4 py-3 text-[13px] font-medium text-text">{section.name}</td>
              <td className="px-4 py-3 text-[13px] text-text/60">{section.department.name}</td>
              <td className="px-4 py-3 text-[13px] text-text">{toFa(section._count.users)}</td>
              <td className="px-4 py-3">
                {section.isActive ? (
                  <span className="inline-flex h-[22px] items-center rounded-full bg-ink px-2 text-[12px] text-white">
                    فعال
                  </span>
                ) : (
                  <NeutralBadge>غیرفعال</NeutralBadge>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="relative flex items-center gap-2">
                  <form action={toggleSectionAction}>
                    <input type="hidden" name="id" value={section.id} />
                    <button type="submit" className={btn.small}>
                      {section.isActive ? "غیرفعال کردن" : "فعال کردن"}
                    </button>
                  </form>
                  <details className="inline-block">
                    <summary className={`${btn.small} cursor-pointer list-none`}>ویرایش</summary>
                    <div className="absolute left-0 z-10 mt-2 w-[380px] rounded-[8px] border border-line bg-surface p-4 shadow-sm">
                      <ActionForm action={updateSectionAction} submitLabel="ذخیره تغییرات">
                        <input type="hidden" name="id" value={section.id} />
                        <div className="space-y-3">
                          <div>
                            <label className={label} htmlFor={`section-name-${section.id}`}>
                              نام بخش
                            </label>
                            <input
                              id={`section-name-${section.id}`}
                              name="name"
                              defaultValue={section.name}
                              className={input}
                              required
                            />
                          </div>
                          <div>
                            <label className={label} htmlFor={`section-department-${section.id}`}>
                              اداره
                            </label>
                            <select
                              id={`section-department-${section.id}`}
                              name="departmentId"
                              defaultValue={section.departmentId}
                              className={input}
                              required
                            >
                              {departments.map((department) => (
                                <option key={department.id} value={department.id}>
                                  {department.name}
                                </option>
                              ))}
                            </select>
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
