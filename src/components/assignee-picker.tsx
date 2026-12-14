"use client";

import { useState } from "react";
import { ROLE_LABELS, type PickerPerson } from "@/lib/roles";

/**
 * Only the people the server considers assignable are passed in, so the
 * cross-section rule is visible in the UI and enforced again on submit.
 */
export function AssigneePicker({
  people,
  defaultSelected = [],
  lockedIds = [],
  name = "assigneeIds",
  single = false,
  hint,
}: {
  people: PickerPerson[];
  defaultSelected?: string[];
  lockedIds?: string[];
  name?: string;
  single?: boolean;
  hint?: string;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>(defaultSelected);

  const filtered = people.filter((person) =>
    person.fullName.includes(query.trim()) || (person.sectionName ?? "").includes(query.trim()),
  );

  const groups = new Map<string, PickerPerson[]>();
  for (const person of filtered) {
    const key = person.sectionName ?? "بدون بخش";
    groups.set(key, [...(groups.get(key) ?? []), person]);
  }

  const toggle = (id: string) => {
    setSelected((current) => {
      if (single) return current.includes(id) ? [] : [id];
      return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    });
  };

  return (
    <div>
      {[...new Set([...selected, ...lockedIds])].map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
      <input
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="جستجوی نام یا بخش"
        className="mb-2 w-full rounded-[6px] border border-line bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text/35 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
        aria-label="جستجوی افراد"
      />
      <div className="max-h-[260px] overflow-y-auto rounded-[6px] border border-line bg-surface p-2">
        {groups.size === 0 ? (
          <p className="px-2 py-3 text-[12px] text-text/50">فردی برای انتخاب وجود ندارد.</p>
        ) : (
          [...groups.entries()].map(([section, members]) => (
            <div key={section} className="mb-2 last:mb-0">
              <p className="px-1 py-1 text-[11px] font-medium text-text/45">{section}</p>
              <ul>
                {members.map((person) => (
                  <li key={person.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-1.5 py-1.5 text-[13px] hover:bg-hover">
                      <span className="flex items-center gap-2">
                        <input
                          type={single ? "radio" : "checkbox"}
                          checked={lockedIds.includes(person.id) || selected.includes(person.id)}
                          disabled={lockedIds.includes(person.id)}
                          onChange={() => toggle(person.id)}
                          className="accent-[#292929] disabled:opacity-60"
                        />
                        <span className="text-text">{person.fullName}</span>
                      </span>
                      <span className="text-[11px] text-text/45">{ROLE_LABELS[person.role]}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
      {hint ? <p className="mt-1.5 text-[12px] text-text/50">{hint}</p> : null}
    </div>
  );
}
