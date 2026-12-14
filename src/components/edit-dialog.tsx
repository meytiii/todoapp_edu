"use client";

import { createContext, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { btn } from "@/components/ui";

/** Forms inside a dialog close it themselves once the action succeeds. */
export const DialogCloseContext = createContext<(() => void) | null>(null);

/**
 * Row edit form as a centred modal. The old <details> popover was clipped by the
 * table's `overflow-x-auto` wrapper and pushed the form under the next rows, so
 * this renders in a portal above everything, locks the page scroll, and closes on
 * Escape, the overlay, the X button, or a successful submit.
 */
export function EditDialog({
  trigger = "ویرایش",
  title,
  children,
}: {
  trigger?: string;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea")?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input:not([type="hidden"]), textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <>
      <button type="button" className={btn.small} onClick={() => setOpen(true)}>
        {trigger}
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 pt-[8vh]"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-[560px] rounded-[8px] border border-line bg-surface p-5 shadow-[0_20px_60px_rgba(23,23,23,0.25)]"
                onKeyDown={onPanelKeyDown}
              >
                <div className="mb-4 flex items-start justify-between gap-4">
                  <h2 id={titleId} className="text-[14px] font-bold text-text">
                    {title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="بستن"
                    className="rounded-[4px] p-1 text-text/50 transition-colors hover:bg-hover hover:text-text"
                  >
                    <X size={16} aria-hidden />
                  </button>
                </div>
                <DialogCloseContext.Provider value={() => setOpen(false)}>
                  {children}
                </DialogCloseContext.Provider>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
