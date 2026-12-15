"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import { btn } from "@/components/ui";
import type { ActionFn } from "@/lib/types";

function ConfirmModal({
  open,
  onClose,
  title,
  message,
  cancelRef,
  confirmRef,
  footer,
  error,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  cancelRef: RefObject<HTMLButtonElement | null>;
  confirmRef: RefObject<HTMLButtonElement | null>;
  footer: ReactNode;
  error?: string | null;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, cancelRef]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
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
          const last = confirmRef.current ?? cancelRef.current;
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
            <TriangleAlert size={18} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-[0.9375rem] font-bold text-text">
              {title}
            </h2>
            <p className="mt-1 text-[0.8125rem] leading-6 text-text/75">{message}</p>
          </div>
        </div>
        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-[6px] border border-alarm/40 bg-alarm/5 px-3 py-2 text-[0.8125rem] text-alarm"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex items-center justify-end gap-2">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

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
      <ConfirmModal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        message={message}
        cancelRef={cancelRef}
        confirmRef={confirmRef}
        footer={
          <>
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
          </>
        }
      />
    </>
  );
}

/**
 * Safe-delete button with a confirmation dialog that renders server validation
 * errors (or pre-computed `blockedReason` guidance) directly inside the modal.
 */
export function DeleteButton({
  id,
  action,
  title,
  message,
  confirmLabel = "حذف",
  blockedReason,
  className = btn.smallDanger,
}: {
  id: string;
  action: ActionFn;
  title: string;
  message: string;
  confirmLabel?: string;
  blockedReason?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(action, {});
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state.error) {
      setErrorMessage(state.error);
    } else if (state.success) {
      setErrorMessage(null);
      setOpen(false);
    }
  }, [state]);

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setErrorMessage(null);
          setOpen(true);
        }}
      >
        حذف
      </button>
      <ConfirmModal
        open={open}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
        title={title}
        message={blockedReason ?? message}
        cancelRef={cancelRef}
        confirmRef={confirmRef}
        error={blockedReason ? null : errorMessage}
        footer={
          blockedReason ? (
            <button
              ref={cancelRef}
              type="button"
              className={btn.secondary}
              onClick={() => setOpen(false)}
            >
              متوجه شدم
            </button>
          ) : (
            <form action={formAction} className="flex items-center gap-2">
              <input type="hidden" name="id" value={id} />
              <button
                ref={cancelRef}
                type="button"
                className={btn.secondary}
                disabled={pending}
                onClick={() => setOpen(false)}
              >
                انصراف
              </button>
              <button ref={confirmRef} type="submit" className={btn.danger} disabled={pending}>
                {pending ? "در حال حذف…" : confirmLabel}
              </button>
            </form>
          )
        }
      />
    </>
  );
}
