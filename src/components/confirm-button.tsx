"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import { btn } from "@/components/ui";

// A submit button that asks first. window.confirm looks nothing like the rest of the app.
export function ConfirmButton({
  children,
  message,
  title = "تایید عملیات",
  confirmLabel = "تایید",
  className = btn.danger,
}: {
  children: ReactNode;
  message: string;
  title?: string;
  confirmLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function confirm() {
    setOpen(false);
    // requestSubmit, not click: this runs the form's server action without asking again.
    triggerRef.current?.form?.requestSubmit();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="submit"
        className={className}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </button>
      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-[420px] rounded-[8px] border border-line bg-surface p-5"
                onKeyDown={(event) => {
                  if (event.key !== "Tab") return;
                  const first = cancelRef.current;
                  const last = confirmRef.current;
                  if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus();
                  } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first?.focus();
                  }
                }}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-alarm/30 bg-alarm/5 text-alarm">
                    <TriangleAlert size={18} />
                  </span>
                  <div className="min-w-0">
                    <h2 id={titleId} className="text-[0.9375rem] font-bold text-text">
                      {title}
                    </h2>
                    <p className="mt-1 text-[0.8125rem] leading-6 text-text/70">{message}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    ref={cancelRef}
                    type="button"
                    className={btn.secondary}
                    onClick={() => setOpen(false)}
                  >
                    انصراف
                  </button>
                  <button ref={confirmRef} type="button" className={btn.danger} onClick={confirm}>
                    {confirmLabel}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
