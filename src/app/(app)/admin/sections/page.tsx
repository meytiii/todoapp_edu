import { prisma } from "@/lib/prisma";
import { ROLE_LABELS, requireRole } from "@/lib/auth";
import { toFa } from "@/lib/jalali";
import {
  createSectionAction,
  deleteSectionAction,
  toggleSectionAction,
  updateSectionAction,
} from "@/actions/admin";
import { ActionForm } from "@/components/action-form";
import { DeleteButton } from "@/components/confirm-button";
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
          where: { role: { in: ["SECTION_HEAD", "DEPARTMENT_HEAD"] }, isActive: true },
          select: { id: true, fullName: true, role: true },
          orderBy: { role: "asc" },
          take: 1,
        },
        _count: { select: { users: true, tasks: true, schedules: true } },
      },
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { isActive: true, role: { in: ["SECTION_HEAD", "DEPARTMENT_HEAD"] } },
      include: {
        department: { select: { name: true } },
        section: { select: { name: true } },
      },
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
    }),
  ]);

  const toHeadOption = (user: (typeof users)[number]) => {
    const roleText = ROLE_LABELS[user.role];
    const scopeText = user.section
      ? `بخش فعلی: ${user.section.name}${user.department ? ` (${user.department.name})` : ""}`
      : user.department
        ? `اداره: ${user.department.name}`
        : "بدون بخش";
    return {
      value: user.id,
      label: user.fullName,
      description: `${roleText} · ${scopeText}`,
    };
  };
  const availableCreateOptions = users.filter((user) => !user.sectionId).map(toHeadOption);
  const emptyHeadMessage =
    availableCreateOptions.length === 0
      ? "مدیر بخش بدون سمت یافت نشد."
      : "موردی یافت نشد.";

  return (
    <div>
      <PageHeader
        title="بخش ها"
        description="هر بخش زیرمجموعه یک اداره است و توسط یک کارشناس مسئول یا رئیس اداره مدیریت می شود."
        bannerSrc="/images/sections.webp"
      />

      <div className="mb-6 rounded-[8px] border border-line bg-surface p-5">
        <h2 className="mb-4 text-base font-bold text-text">ثبت بخش جدید</h2>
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
                مدیر بخش
              </label>
              <Select
                id="section-head"
                name="headUserId"
                searchable
                searchPlaceholder="جستجوی نام کارشناس مسئول یا رئیس اداره..."
                emptyMessage={emptyHeadMessage}
                placeholder="انتخاب مدیر بخش"
                options={[
                  { value: "", label: "انتخاب نشده (بعدا تعیین شود)" },
                  ...availableCreateOptions,
                ]}
              />
            </div>
          </div>
        </ActionForm>
      </div>

      <Table head={["نام بخش", "اداره", "مدیر بخش", "کاربران", "وضعیت", "عملیات"]}>
        {sections.length === 0 ? (
          <tr>
            <td colSpan={6} className="px-4 py-10 text-center text-sm text-text/50">
              موردی ثبت نشده است.
            </td>
          </tr>
        ) : (
          sections.map((section) => {
            const currentHead = section.users[0] ?? null;
            const blockedReason =
              section._count.users > 0
                ? `این بخش دارای ${toFa(section._count.users)} کاربر است و قابل حذف نیست. ابتدا کاربران بخش را منتقل کنید یا بخش را غیرفعال کنید.`
                : section._count.tasks > 0 || section._count.schedules > 0
                  ? `برای این بخش ${toFa(section._count.tasks)} کار و ${toFa(section._count.schedules)} زمان بندی ثبت شده است و قابل حذف نیست. می توانید آن را غیرفعال کنید.`
                  : undefined;
            const currentHeadUser = currentHead
              ? users.find((user) => user.id === currentHead.id) ?? null
              : null;
            const editHeadOptions = [
              { value: "", label: "انتخاب نشده (حذف مدیر بخش)" },
              ...(currentHeadUser ? [toHeadOption(currentHeadUser)] : []),
              ...users
                .filter(
                  (user) =>
                    !user.sectionId &&
                    (user.role !== "DEPARTMENT_HEAD" ||
                      !user.departmentId ||
                      user.departmentId === section.departmentId),
                )
                .map(toHeadOption),
            ];
            return (
              <tr key={section.id} className="hover:bg-[#FBF9F5]">
                <td className="px-4 py-3 text-sm font-medium text-text">{section.name}</td>
                <td className="px-4 py-3 text-sm text-text/60">{section.department.name}</td>
                <td className="px-4 py-3 text-sm text-text">
                  {currentHead ? currentHead.fullName : <NeutralBadge>تعیین نشده</NeutralBadge>}
                </td>
                <td className="px-4 py-3 text-sm text-text">{toFa(section._count.users)}</td>
                <td className="px-4 py-3">
                  {section.isActive ? (
                    <span className="inline-flex h-[24px] items-center rounded-full bg-ink px-2.5 text-[0.8125rem] text-white">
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
                              مدیر بخش
                            </label>
                            <Select
                              id={`section-head-${section.id}`}
                              name="headUserId"
                              defaultValue={currentHead?.id ?? ""}
                              searchable
                              searchPlaceholder="جستجوی نام کارشناس مسئول یا رئیس اداره..."
                              emptyMessage={emptyHeadMessage}
                              placeholder="انتخاب مدیر بخش"
                              options={editHeadOptions}
                            />
                          </div>
                        </div>
                      </ActionForm>
                    </EditDialog>
                    <DeleteButton
                      id={section.id}
                      action={deleteSectionAction}
                      title={`حذف ${section.name}`}
                      message={`بخش «${section.name}» برای همیشه حذف شود؟`}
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
