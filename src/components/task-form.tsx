"use client";

import { useState } from "react";
import type { Priority, TaskType } from "@prisma/client";
import { createTaskAction, updateTaskAction } from "@/actions/tasks";
import { ActionForm } from "@/components/action-form";
import { AssigneePicker } from "@/components/assignee-picker";
import type { PickerPerson } from "@/lib/roles";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { Select } from "@/components/select";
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
            <Select
              id="type"
              name="type"
              value={type}
              onChange={(next) => setType(next as TaskType)}
              options={[
                { value: "SOLO", label: "شخصی" },
                { value: "GROUP", label: "گروهی" },
              ]}
            />
          ) : (
            <>
              <input type="hidden" name="type" value={type} />
              <p className="rounded-[6px] border border-line bg-head px-3 py-2 text-sm text-text">
                {type === "GROUP" ? "گروهی" : "شخصی"}
              </p>
            </>
          )}
        </div>

        <div>
          <label className={label} htmlFor="priority">
            اولویت
          </label>
          <Select id="priority" name="priority" defaultValue={defaults?.priority ?? "MEDIUM"} options={PRIORITY_OPTIONS} />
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
            <Select
              id="sectionId"
              name="sectionId"
              defaultValue={defaults?.sectionId ?? ""}
              options={[
                { value: "", label: "بدون بخش مشخص" },
                ...sections.map((section) => ({ value: section.id, label: section.name })),
              ]}
            />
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
            className="block w-full cursor-pointer rounded-[6px] border border-line bg-surface px-3 py-2 text-[0.8125rem] text-text/70 file:ml-3 file:rounded-[4px] file:border-0 file:bg-head file:px-3 file:py-1 file:text-[0.8125rem] file:text-text"
          />
          <p className="mt-1 text-[0.8125rem] text-text/50">حداکثر حجم هر فایل ۲۰ مگابایت.</p>
        </div>
      </div>
    </ActionForm>
  );
}
