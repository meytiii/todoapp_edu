"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  JALALI_MONTHS,
  WEEKDAYS,
  formatJalali,
  isOffDay,
  jalaliMonthLength,
  jalaliParts,
  jalaliToDate,
  parseIsoDate,
  persianWeekday,
  toFa,
} from "@/lib/jalali";

/**
 * Offline RTL Jalali date picker. Thursday and Friday are shown as the official
 * weekend. Emits the Gregorian ISO day (YYYY-MM-DD) into a hidden input.
 */
export function JalaliDatePicker({
  name,
  id,
  defaultValue,
  todayIso,
}: {
  name: string;
  id: string;
  defaultValue?: string | null;
  todayIso: string;
}) {
  const todayDate = parseIsoDate(todayIso) ?? new Date();
  const [value, setValue] = useState(defaultValue || "");
  const [open, setOpen] = useState(false);

  const base = value ? parseIsoDate(value) ?? todayDate : todayDate;
  const [view, setView] = useState(() => {
    const parts = jalaliParts(base);
    return { jy: parts.jy, jm: parts.jm };
  });

  const firstWeekday = persianWeekday(jalaliToDate(view.jy, view.jm, 1));
  const days = jalaliMonthLength(view.jy, view.jm);
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];

  const moveMonth = (delta: number) => {
    setView((current) => {
      const month = current.jm + delta;
      if (month < 1) return { jy: current.jy - 1, jm: 12 };
      if (month > 12) return { jy: current.jy + 1, jm: 1 };
      return { ...current, jm: month };
    });
  };

  const selectedParts = value ? jalaliParts(parseIsoDate(value) ?? todayDate) : null;
  const todayParts = jalaliParts(todayDate);

  return (
    <div className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        className="flex h-[38px] w-full items-center justify-between gap-2 rounded-[6px] border border-line bg-surface px-3 text-sm text-text transition-colors hover:bg-hover focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={value ? "text-text" : "text-text/40"}>
          {value ? formatJalali(parseIsoDate(value)) : "انتخاب تاریخ"}
        </span>
        <span className="flex items-center gap-2">
          {value ? (
            <X
              size={14}
              className="text-text/40 hover:text-text"
              onClick={(event) => {
                event.stopPropagation();
                setValue("");
              }}
              aria-hidden
            />
          ) : null}
          <CalendarDays size={15} className="text-text/50" aria-hidden />
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="انتخاب تاریخ شمسی"
          className="absolute right-0 z-30 mt-2 w-[286px] rounded-[8px] border border-line bg-surface p-3 shadow-sm"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" className="p-1 text-text/60 hover:text-text" onClick={() => moveMonth(-1)} aria-label="ماه قبل">
              <ChevronRight size={16} />
            </button>
            <p className="text-sm font-medium text-text">
              {JALALI_MONTHS[view.jm - 1]} {toFa(view.jy)}
            </p>
            <button type="button" className="p-1 text-text/60 hover:text-text" onClick={() => moveMonth(1)} aria-label="ماه بعد">
              <ChevronLeft size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day, index) => (
              <span
                key={day}
                className={`py-1 text-xs ${isOffDay(index) ? "text-text/35" : "text-text/55"}`}
              >
                {day.slice(0, 1)}
              </span>
            ))}
            {cells.map((day, index) => {
              if (day === null) return <span key={`empty-${index}`} />;
              const weekday = (firstWeekday + day - 1) % 7;
              const isSelected =
                selectedParts?.jy === view.jy &&
                selectedParts?.jm === view.jm &&
                selectedParts?.jd === day;
              const isToday =
                todayParts.jy === view.jy && todayParts.jm === view.jm && todayParts.jd === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setValue(jalaliToDate(view.jy, view.jm, day).toISOString().slice(0, 10));
                    setOpen(false);
                  }}
                  className={`flex h-8 items-center justify-center rounded-[4px] text-[0.8125rem] transition-colors ${
                    isSelected
                      ? "bg-ink font-medium text-white"
                      : isOffDay(weekday)
                        ? "bg-head text-text/45 hover:bg-hover"
                        : "text-text hover:bg-hover"
                  } ${isToday && !isSelected ? "ring-1 ring-gold" : ""}`}
                  aria-label={`${toFa(day)} ${JALALI_MONTHS[view.jm - 1]}`}
                  aria-pressed={isSelected}
                >
                  {toFa(day)}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <button
              type="button"
              className="text-[0.8125rem] text-text/60 hover:text-text"
              onClick={() => {
                setValue(todayIso);
                setView({ jy: todayParts.jy, jm: todayParts.jm });
                setOpen(false);
              }}
            >
              امروز
            </button>
            <button type="button" className="text-[0.8125rem] text-text/60 hover:text-text" onClick={() => setOpen(false)}>
              بستن
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
