"use client";

import { useState } from "react";
import { Flag, User, Users } from "lucide-react";
import type { Priority, TaskType } from "@prisma/client";
import { createTaskAction, updateTaskAction } from "@/actions/tasks";
import { ActionForm } from "@/components/action-form";
import { AssigneePicker } from "@/components/assignee-picker";
import type { PickerPerson } from "@/lib/roles";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { FileDropzone } from "@/components/file-dropzone";
import { Select } from "@/components/select";
import { input, label } from "@/components/ui";
import { PRIORITY_OPTIONS } from "@/lib/tasks-shared";

const PRIORITY_TONES: Record<Priority, "gold" | "ink" | "alarm" | "muted"> = {
  LOW: "muted",
  MEDIUM: "gold",
  HIGH: "ink",
  URGENT: "alarm",
};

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
                { value: "SOLO", label: "شخصی", icon: <User size={13} />, tone: "muted" },
                { value: "GROUP", label: "گروهی", icon: <Users size={13} />, tone: "gold" },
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
          <Select
            id="priority"
            name="priority"
            defaultValue={defaults?.priority ?? "MEDIUM"}
            options={PRIORITY_OPTIONS.map((option) => ({
              ...option,
              icon: <Flag size={13} />,
              tone: PRIORITY_TONES[option.value as Priority],
            }))}
          />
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
          <FileDropzone />
        </div>
      </div>
    </ActionForm>
  );
}
