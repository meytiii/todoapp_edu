import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import { createSectionAction, toggleSectionAction, updateSectionAction } from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { EditDialog } from "@/components/edit-dialog";
import { Select } from "@/components/select";
import { PageHeader, Table, btn, input, label, NeutralBadge } from "@/components/ui";

export const metadata = { title: "بخش ها | مدیر سیستم" };

export default async function SectionsPage() {
  await requireRole("SUPERUSER");
  const [sections, departments, users] = await Promise.all([
    prisma.section.findMany({
      orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
      include: {
        department: true,
        users: {
          where: { role: "SECTION_HEAD", isActive: true },
          select: { id: true, fullName: true },
          take: 1,
        },
        _count: { select: { users: true } },
      },
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { isActive: true, role: "SECTION_HEAD" },
      include: {
        department: { select: { name: true } },
        section: { select: { name: true } },
      },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const userOptions = users.map((user) => ({
    value: user.id,
    label: user.fullName,
    description: user.section
      ? `بخش فعلی: ${user.section.name}${user.department ? ` (${user.department.name})` : ""}`
      : "بدون بخش",
  }));
  const emptyHeadMessage =
    users.length === 0 ? "کاربری با نقش کارشناس مسئول ثبت نشده است." : "موردی یافت نشد.";

  return (
    <div>
      <PageHeader
        title="بخش ها"
        description="هر بخش زیرمجموعه یک اداره است و توسط یک کارشناس مسئول مدیریت می شود."
        bannerSrc="/images/sections.webp"
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-[14px] font-bold text-text">ثبت بخش جدید</h2>
        <ActionForm action={createSectionAction} submitLabel="ثبت بخش" className="max-w-3xl">
          <div className="grid gap-4 sm:grid-cols-3">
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
              <Select
                id="section-department"
                name="departmentId"
                options={[
                  { value: "", label: "انتخاب اداره" },
                  ...departments.map((department) => ({ value: department.id, label: department.name })),
                ]}
              />
            </div>
            <div>
              <label className={label} htmlFor="section-head">
                کارشناس مسئول
              </label>
              <Select
                id="section-head"
                name="headUserId"
                searchable
                searchPlaceholder="جستجوی نام کارشناس مسئول..."
                emptyMessage={emptyHeadMessage}
                placeholder="انتخاب کارشناس مسئول"
                options={[
                  { value: "", label: "انتخاب نشده (بعدا تعیین شود)" },
                  ...userOptions,
                ]}
              />
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام بخش", "اداره", "کارشناس مسئول", "کاربران", "وضعیت", "عملیات"]}>
        {sections.length === 0 ? (
          <tr>
            <td colSpan={6} className="px-4 py-10 text-center text-[13px] text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          sections.map((section) => {
            const currentHead = section.users[0] ?? null;
            return (
              <tr key={section.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3 text-[13px] font-medium text-text">{section.name}</td>
                <td className="px-4 py-3 text-[13px] text-text/60">{section.department.name}</td>
                <td className="px-4 py-3 text-[13px] text-text">
                  {currentHead ? currentHead.fullName : <NeutralBadge>تعیین نشده</NeutralBadge>}
                </td>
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
                    <EditDialog title={`ویرایش ${section.name}`}>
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
                            <Select
                              id={`section-department-${section.id}`}
                              name="departmentId"
                              defaultValue={section.departmentId}
                              options={departments.map((department) => ({
                                value: department.id,
                                label: department.name,
                              }))}
                            />
                          </div>
                          <div>
                            <label className={label} htmlFor={`section-head-${section.id}`}>
                              کارشناس مسئول
                            </label>
                            <Select
                              id={`section-head-${section.id}`}
                              name="headUserId"
                              defaultValue={currentHead?.id ?? ""}
                              searchable
                              searchPlaceholder="جستجوی نام کارشناس مسئول..."
                              emptyMessage={emptyHeadMessage}
                              placeholder="انتخاب کارشناس مسئول"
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
