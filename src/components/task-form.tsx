"use client";

import { useState } from "react";
import type { Priority, TaskType } from "@prisma/client";
import { createTaskAction, updateTaskAction } from "@/actions/tasks";
import { ActionForm } from "@/components/action-form";
import { AssigneePicker } from "@/components/assignee-picker";
import type { PickerPerson } from "@/lib/roles";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { input, label } from "@/components/ui";
import { PRIORITY_OPTIONS } from "@/lib/tasks-shared";

export type TaskFormDefaults = {
  id?: string;
  title?: string;
  description?: string;
  type?: TaskType;
  priority?: Priority;
  dueDate?: string | null;
  sectionId?: string | null;
  assigneeIds?: string[];
};

export function TaskForm({
  mode,
  defaults,
  people,
  sections,
  todayIso,
  role,
  lockedIds = [],
}: {
  mode: "create" | "edit";
  defaults?: TaskFormDefaults;
  people: PickerPerson[];
  sections: { id: string; name: string }[];
  todayIso: string;
  role: string;
  lockedIds?: string[];
}) {
  const [type, setType] = useState<TaskType>(defaults?.type ?? "SOLO");
  const canPickType = mode === "create" && role !== "SPECIALIST";
  const isDepartmentHead = role === "DEPARTMENT_HEAD";
  const showPeople = type === "GROUP" || isDepartmentHead;

  return (
    <ActionForm
      action={mode === "create" ? createTaskAction : updateTaskAction}
      submitLabel={mode === "create" ? "ثبت کار" : "ذخیره تغییرات"}
      className="rounded-[8px] border border-line bg-surface p-5"
    >
      {defaults?.id ? <input type="hidden" name="id" value={defaults.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="title">
            عنوان کار <span className="text-gold">*</span>
          </label>
          <input
            id="title"
            name="title"
            defaultValue={defaults?.title}
            className={input}
            required
            maxLength={200}
          />
        </div>

        <div>
          <label className={label} htmlFor="type">
            نوع کار
          </label>
          {canPickType ? (
            <select
              id="type"
              name="type"
              className={input}
              value={type}
              onChange={(event) => setType(event.target.value as TaskType)}
            >
              <option value="SOLO">شخصی</option>
              <option value="GROUP">گروهی</option>
            </select>
          ) : (
            <>
              <input type="hidden" name="type" value={type} />
              <p className="rounded-[6px] border border-line bg-head px-3 py-2 text-[13px] text-text">
                {type === "GROUP" ? "گروهی" : "شخصی"}
              </p>
            </>
          )}
        </div>

        <div>
          <label className={label} htmlFor="priority">
            اولویت
          </label>
          <select id="priority" name="priority" defaultValue={defaults?.priority ?? "MEDIUM"} className={input}>
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={label} htmlFor="dueDate">
            مهلت انجام (شمسی)
          </label>
          <JalaliDatePicker
            id="dueDate"
            name="dueDate"
            todayIso={todayIso}
            defaultValue={defaults?.dueDate ?? null}
          />
        </div>

        {isDepartmentHead && type === "GROUP" && sections.length > 0 ? (
          <div>
            <label className={label} htmlFor="sectionId">
              بخش
            </label>
            <select id="sectionId" name="sectionId" defaultValue={defaults?.sectionId ?? ""} className={input}>
              <option value="">بدون بخش مشخص</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="sm:col-span-2">
          <label className={label} htmlFor="description">
            شرح کار <span className="text-gold">*</span>
          </label>
          <textarea
            id="description"
            name="description"
            defaultValue={defaults?.description}
            rows={5}
            className={input}
            required
          />
        </div>

        {showPeople ? (
          <div className="sm:col-span-2">
            <label className={label}>
              {type === "GROUP" ? "اعضای کار گروهی" : "مسئول کار"}
            </label>
            <AssigneePicker
              people={people}
              defaultSelected={defaults?.assigneeIds ?? []}
              lockedIds={lockedIds}
              single={type === "SOLO"}
              hint={
                type === "GROUP"
                  ? "کارشناس مسئول می تواند کارشناسان بخش خود و کارشناسان مسئول سایر بخش ها را اضافه کند."
                  : undefined
              }
            />
          </div>
        ) : null}

        <div className="sm:col-span-2">
          <label className={label} htmlFor="attachments">
            پیوست ها (اختیاری)
          </label>
          <input
            id="attachments"
            name="attachments"
            type="file"
            multiple
            className="block w-full cursor-pointer rounded-[6px] border border-line bg-surface px-3 py-2 text-[12px] text-text/70 file:ml-3 file:rounded-[4px] file:border-0 file:bg-head file:px-3 file:py-1 file:text-[12px] file:text-text"
          />
          <p className="mt-1 text-[12px] text-text/50">حداکثر حجم هر فایل ۲۰ مگابایت.</p>
        </div>
      </div>
    </ActionForm>
  );
}
