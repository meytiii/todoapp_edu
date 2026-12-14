"use client";

import { useState } from "react";
import type { Priority, Recurrence, TaskType } from "@prisma/client";
import { createScheduleAction } from "@/actions/schedules";
import { ActionForm } from "@/components/action-form";
import { AssigneePicker } from "@/components/assignee-picker";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { Select } from "@/components/select";
import { input, label } from "@/components/ui";
import { PRIORITY_OPTIONS } from "@/lib/tasks-shared";
import { RECURRENCE_OPTIONS } from "@/lib/schedules-shared";
import { WEEKDAYS } from "@/lib/jalali";
import type { PickerPerson } from "@/lib/roles";

export function ScheduleForm({
  people,
  sections,
  todayIso,
  role,
}: {
  people: PickerPerson[];
  sections: { id: string; name: string }[];
  todayIso: string;
  role: string;
}) {
  const [type, setType] = useState<TaskType>("GROUP");
  const [recurrence, setRecurrence] = useState<Recurrence>("WEEKLY");
  const canPickType = role !== "SPECIALIST";
  const isDepartmentHead = role === "DEPARTMENT_HEAD";

  return (
    <ActionForm
      action={createScheduleAction}
      submitLabel="ثبت زمان بندی"
      className="rounded-[8px] border border-line bg-surface p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="title">
            عنوان کار <span className="text-gold">*</span>
          </label>
          <input id="title" name="title" className={input} required maxLength={200} />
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
                { value: "GROUP", label: "گروهی" },
                { value: "SOLO", label: "شخصی" },
              ]}
            />
          ) : (
            <>
              <input type="hidden" name="type" value="SOLO" />
              <p className="rounded-[6px] border border-line bg-head px-3 py-2 text-[13px] text-text">شخصی</p>
            </>
          )}
        </div>

        <div>
          <label className={label} htmlFor="priority">
            اولویت
          </label>
          <Select id="priority" name="priority" defaultValue="MEDIUM" options={PRIORITY_OPTIONS} />
        </div>

        <div>
          <label className={label} htmlFor="recurrence">
            دوره تکرار
          </label>
          <Select
            id="recurrence"
            name="recurrence"
            value={recurrence}
            onChange={(next) => setRecurrence(next as Recurrence)}
            options={RECURRENCE_OPTIONS}
          />
        </div>

        <div>
          <label className={label} htmlFor="startDate">
            تاریخ شروع (شمسی) <span className="text-gold">*</span>
          </label>
          <JalaliDatePicker id="startDate" name="startDate" todayIso={todayIso} defaultValue={todayIso} />
        </div>

        {recurrence === "WEEKLY" ? (
          <div className="sm:col-span-2">
            <label className={label}>روزهای هفته</label>
            <div className="flex flex-wrap gap-3">
              {WEEKDAYS.map((day, index) => (
                <label key={day} className="flex items-center gap-1.5 text-[13px] text-text">
                  <input type="checkbox" name="weekdays" value={index + 1} defaultChecked={index < 5} />
                  {day}
                </label>
              ))}
            </div>
            <p className="mt-1 text-[12px] text-text/50">پنج شنبه و جمعه تعطیل رسمی هستند.</p>
          </div>
        ) : null}

        {recurrence === "MONTHLY" ? (
          <div>
            <label className={label} htmlFor="dayOfMonth">
              روز ماه (۱ تا ۳۰)
            </label>
            <input
              id="dayOfMonth"
              name="dayOfMonth"
              type="number"
              min={1}
              max={30}
              defaultValue={1}
              className={input}
              dir="ltr"
            />
          </div>
        ) : null}

        {isDepartmentHead && type === "GROUP" && sections.length > 0 ? (
          <div>
            <label className={label} htmlFor="sectionId">
              بخش
            </label>
            <Select
              id="sectionId"
              name="sectionId"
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
          <textarea id="description" name="description" rows={4} className={input} required />
        </div>

        {type === "GROUP" ? (
          <div className="sm:col-span-2">
            <label className={label}>اعضای کار گروهی</label>
            <AssigneePicker people={people} />
          </div>
        ) : null}
      </div>
    </ActionForm>
  );
}
