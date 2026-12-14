"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

const triggerClass =
  "flex h-[38px] w-full items-center justify-between gap-2 rounded-[6px] border border-line bg-surface px-3 text-[13px] text-text transition-colors hover:bg-hover focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * RTL listbox replacing the native <select> everywhere in the app.
 *
 * The panel is portalled to <body> with fixed positioning: most of these fields
 * sit inside `overflow-x-auto` table wrappers and `<details>` popovers, which
 * would clip an absolutely positioned list. The value is submitted through a
 * hidden input, so server actions and GET filter forms still read it by name.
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
  const [active, setActive] = useState(-1);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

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
    const openUp = below < 160 && above > below;
    setStyle({
      top: openUp ? undefined : `${rect.bottom + 8}px`,
      bottom: openUp ? `${vh - rect.top + 8}px` : undefined,
      right: `${Math.min(vw - rect.right, vw - rect.width - margin)}px`,
      minWidth: `${rect.width}px`,
      maxWidth: `${vw - margin * 2}px`,
      maxHeight: `${Math.max(120, Math.min(320, openUp ? above : below))}px`,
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
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function firstEnabled(from: number, step: number) {
    const total = options.length;
    if (!total) return -1;
    let index = from;
    for (let i = 0; i < total; i += 1) {
      if (index < 0) index = total - 1;
      if (index >= total) index = 0;
      if (!options[index]?.disabled) return index;
      index += step;
    }
    return -1;
  }

  function openPanel() {
    if (disabled || open) return;
    const index = options.findIndex((option) => option.value === current && !option.disabled);
    setActive(index >= 0 ? index : firstEnabled(0, 1));
    setOpen(true);
  }

  function choose(option: SelectOption) {
    if (option.disabled) return;
    if (value === undefined) setInner(option.value);
    onChange?.(option.value);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive(firstEnabled(active + step, step));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActive(firstEnabled(0, 1));
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActive(firstEnabled(options.length - 1, -1));
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[active];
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
        <span className={`min-w-0 truncate ${selected ? "" : "text-text/40"}`}>
          {selected?.label ?? placeholder}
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
              className="select-panel overflow-y-auto overscroll-contain rounded-[6px] border border-line bg-surface shadow-[0_10px_30px_rgba(23,23,23,0.12)] outline-none"
              style={{ position: "fixed", zIndex: 70, ...(style ?? { visibility: "hidden" }) }}
              onKeyDown={onPanelKeyDown}
            >
              {options.map((option, index) => (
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
                  className={`flex w-full items-center gap-2 border-b border-line px-3 py-2 text-start text-[13px] text-text transition-colors last:border-b-0 ${
                    index === active ? "bg-head" : ""
                  } ${option.value === current ? "font-bold" : ""} ${
                    option.disabled ? "cursor-not-allowed opacity-45" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate text-start">{option.label}</span>
                  {option.description ? (
                    <span className="shrink-0 text-[11px] text-text/45">{option.description}</span>
                  ) : null}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
