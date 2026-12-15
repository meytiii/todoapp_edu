"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  /** Small icon badge drawn before the label. Pass a rendered icon, not a component. */
  icon?: ReactNode;
  tone?: "gold" | "ink" | "alarm" | "muted";
  disabled?: boolean;
};

const TONES = {
  gold: "border-gold/40 bg-gold/10 text-gold",
  ink: "border-ink/25 bg-ink/5 text-ink",
  alarm: "border-alarm/30 bg-alarm/5 text-alarm",
  muted: "border-line bg-head text-text/50",
};

function OptionIcon({ option }: { option: SelectOption }) {
  if (!option.icon) return null;
  return (
    <span
      aria-hidden
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border ${TONES[option.tone ?? "muted"]}`}
    >
      {option.icon}
    </span>
  );
}

function normalizeFa(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ");
}

const triggerClass =
  "flex h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] border border-line bg-surface px-3 text-sm text-text transition-colors hover:bg-hover focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * RTL listbox replacing the native <select> everywhere in the app.
 *
 * The panel is portalled to <body> with fixed positioning so the `overflow-x-auto`
 * table wrappers cannot clip it and it can sit above the edit modal's overlay.
 * The value is submitted through a hidden input, so server actions and GET filter
 * forms still read it by name.
 *
 * Uncontrolled by default (defaultValue); pass `value` + `onChange` to drive it.
 */
export function Select({
  name,
  id,
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder = "انتخاب کنید",
  searchable = false,
  searchPlaceholder = "جستجو...",
  emptyMessage = "موردی یافت نشد.",
  disabled = false,
  className = "",
}: {
  name: string;
  id?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
}) {
  const autoId = useId();
  const triggerId = id ?? `select-${autoId}`;
  const panelId = `${triggerId}-panel`;

  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const selected = options.find((option) => option.value === current);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const filteredOptions = useMemo(() => {
    if (!searchable) return options;
    const term = normalizeFa(query);
    if (!term) return options;
    return options.filter((option) => {
      const hay = normalizeFa(`${option.label} ${option.description ?? ""}`);
      return hay.includes(term);
    });
  }, [options, query, searchable]);

  // Panel geometry comes from the trigger alone, so it can be placed in the same
  // commit that opens it. RTL: the right edges line up and the panel grows left.
  function place() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const below = vh - rect.bottom - 8 - margin;
    const above = rect.top - 8 - margin;
    const openUp = below < 200 && above > below;
    setStyle({
      top: openUp ? undefined : `${rect.bottom + 8}px`,
      bottom: openUp ? `${vh - rect.top + 8}px` : undefined,
      right: `${Math.min(vw - rect.right, vw - rect.width - margin)}px`,
      minWidth: `${rect.width}px`,
      maxWidth: `${vw - margin * 2}px`,
      maxHeight: `${Math.max(160, Math.min(340, openUp ? above : below))}px`,
    });
  }

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const reposition = () => place();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Capture-phase stopPropagation prevents an enclosing EditDialog from closing on the same Escape press.
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (searchable) {
      searchRef.current?.focus({ preventScroll: true });
    } else {
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function firstEnabled(list: SelectOption[], from: number, step: number) {
    const total = list.length;
    if (!total) return -1;
    let index = from;
    for (let i = 0; i < total; i += 1) {
      if (index < 0) index = total - 1;
      if (index >= total) index = 0;
      if (!list[index]?.disabled) return index;
      index += step;
    }
    return -1;
  }

  function openPanel() {
    if (disabled || open) return;
    setQuery("");
    const index = options.findIndex((option) => option.value === current && !option.disabled);
    setActive(index >= 0 ? index : firstEnabled(options, 0, 1));
    setOpen(true);
  }

  function choose(option: SelectOption) {
    if (option.disabled) return;
    if (value === undefined) setInner(option.value);
    onChange?.(option.value);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus({ preventScroll: true });
  }

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive(firstEnabled(filteredOptions, active + step, step));
      return;
    }
    if (event.key === "Home" && document.activeElement !== searchRef.current) {
      event.preventDefault();
      setActive(firstEnabled(filteredOptions, 0, 1));
      return;
    }
    if (event.key === "End" && document.activeElement !== searchRef.current) {
      event.preventDefault();
      setActive(firstEnabled(filteredOptions, filteredOptions.length - 1, -1));
      return;
    }
    if (event.key === "Enter" || (event.key === " " && document.activeElement !== searchRef.current)) {
      event.preventDefault();
      const option = filteredOptions[active];
      if (option) choose(option);
    }
  }

  return (
    <div className={`relative ${className}`}>
      <input type="hidden" name={name} value={current} />
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={triggerClass}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? setOpen(false) : openPanel())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openPanel();
          }
        }}
      >
        <span className={`flex min-w-0 items-center gap-2 ${selected ? "" : "text-text/40"}`}>
          {selected ? <OptionIcon option={selected} /> : null}
          <span className="min-w-0 truncate">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-text/50 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              role="listbox"
              tabIndex={-1}
              aria-activedescendant={active >= 0 ? `${panelId}-${active}` : undefined}
              className="select-panel flex flex-col overflow-hidden rounded-[6px] border border-line bg-surface shadow-[0_10px_30px_rgba(23,23,23,0.12)] outline-none"
              style={{ position: "fixed", zIndex: 70, ...(style ?? { visibility: "hidden" }) }}
              onKeyDown={onPanelKeyDown}
            >
              {searchable ? (
                <div className="shrink-0 border-b border-line bg-surface p-2">
                  <div className="relative flex items-center">
                    <Search
                      size={14}
                      className="pointer-events-none absolute right-2.5 text-text/40"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(event) => {
                        const next = event.target.value;
                        setQuery(next);
                        const term = normalizeFa(next);
                        const nextList = term
                          ? options.filter((option) =>
                              normalizeFa(`${option.label} ${option.description ?? ""}`).includes(term),
                            )
                          : options;
                        setActive(firstEnabled(nextList, 0, 1));
                      }}
                      placeholder={searchPlaceholder}
                      aria-label={searchPlaceholder}
                      className="h-[34px] w-full rounded-[6px] border border-line bg-ivory/60 pr-8 pl-2.5 text-sm text-text placeholder:text-text/40 focus:border-gold focus:bg-surface focus:outline-none focus:ring-2 focus:ring-gold/30"
                    />
                  </div>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {filteredOptions.length === 0 ? (
                  <p className="px-3 py-3 text-center text-[0.8125rem] text-text/50">{emptyMessage}</p>
                ) : (
                  filteredOptions.map((option, index) => (
                    <button
                      key={`${option.value}-${index}`}
                      id={`${panelId}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={option.value === current}
                      data-active={index === active}
                      disabled={option.disabled}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(option)}
                      className={`flex w-full cursor-pointer items-center gap-2 border-b border-line px-3 py-2 text-start text-sm text-text transition-colors last:border-b-0 ${
                        index === active ? "bg-head" : ""
                      } ${option.value === current ? "font-bold" : ""} ${
                        option.disabled ? "cursor-not-allowed opacity-45" : ""
                      }`}
                    >
                      <OptionIcon option={option} />
                      <span className="min-w-0 flex-1 truncate text-start">{option.label}</span>
                      {option.description ? (
                        <span className="shrink-0 text-xs text-text/45">{option.description}</span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
