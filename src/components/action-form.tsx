"use client";

import { useActionState, useContext, useEffect } from "react";
import type { ReactNode } from "react";
import type { ActionFn } from "@/lib/types";
import { btn } from "@/components/ui";
import { DialogCloseContext } from "@/components/edit-dialog";

export function ActionForm({
  action,
  children,
  submitLabel,
  submitClassName = btn.primary,
  className = "",
  footer,
}: {
  action: ActionFn;
  children: ReactNode;
  submitLabel: string;
  submitClassName?: string;
  className?: string;
  footer?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const closeDialog = useContext(DialogCloseContext);

  // Inside an EditDialog: a saved row closes the modal, the table shows the change.
  useEffect(() => {
    if (state.success) closeDialog?.();
  }, [state.success, closeDialog]);

  return (
    // noValidate: browser bubbles are English; every field is validated on the server with Persian messages.
    <form action={formAction} className={className} noValidate>
      {children}
      {state.error ? (
        <p role="alert" className="mt-3 rounded-[6px] border border-alarm/40 bg-alarm/5 px-3 py-2 text-[0.8125rem] text-alarm">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="mt-3 rounded-[6px] border border-gold/50 bg-gold/10 px-3 py-2 text-[0.8125rem] text-text">
          {state.success}
        </p>
      ) : null}
      <div className="mt-5 flex items-center justify-between gap-3">
        <button type="submit" className={submitClassName} disabled={pending}>
          {pending ? "در حال ذخیره…" : submitLabel}
        </button>
        {footer}
      </div>
    </form>
  );
}

export function ConfirmButton({
  children,
  message,
  className = btn.danger,
}: {
  children: ReactNode;
  message: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
