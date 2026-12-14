"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Trash2 } from "lucide-react";
import { toFa } from "@/lib/jalali";
import { AttachmentList } from "@/components/attachment-list";
import { btn, input } from "@/components/ui";

export function WorkLogItem({
  id,
  body,
  authorName,
  createdAtLabel,
  updatedLabel,
  remainingMs,
  canEdit,
  attachments,
}: {
  id: string;
  body: string;
  authorName: string;
  createdAtLabel: string;
  updatedLabel: string | null;
  remainingMs: number;
  canEdit: boolean;
  attachments: { id: string; originalName: string; size: number }[];
}) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(remainingMs);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(body);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = setInterval(() => {
      setRemaining((current) => Math.max(0, current - 30_000));
    }, 30_000);
    return () => clearInterval(timer);
  }, [remaining]);

  const locked = remaining <= 0;
  const minutesLeft = Math.ceil(remaining / 60_000);

  async function save() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/worklogs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: draft }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(data.error ?? "ذخیره گزارش ناموفق بود.");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm("این گزارش حذف شود؟")) return;
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/worklogs/${id}`, { method: "DELETE" });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(data.error ?? "حذف گزارش ناموفق بود.");
      return;
    }
    router.refresh();
  }

  return (
    <li className="rounded-[8px] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-head text-[11px] font-bold text-text">
            {authorName.slice(0, 1)}
          </span>
          <span className="text-[13px] font-medium text-text">{authorName}</span>
          <span className="text-[12px] text-text/45">{createdAtLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          {locked ? (
            <span className="flex items-center gap-1 text-[11px] text-text/40">
              <Lock size={12} aria-hidden />
              قفل شده
            </span>
          ) : canEdit ? (
            <span className="text-[11px] text-gold">
              {toFa(minutesLeft)} دقیقه تا پایان بازه ویرایش
            </span>
          ) : null}
          {canEdit && !locked && !editing ? (
            <>
              <button type="button" className={btn.small} onClick={() => setEditing(true)}>
                <Pencil size={13} aria-hidden />
                ویرایش
              </button>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-alarm bg-surface px-3 text-[12px] font-medium text-alarm transition-colors hover:bg-alarm hover:text-white disabled:opacity-50"
                onClick={remove}
                disabled={busy}
              >
                <Trash2 size={13} aria-hidden />
                حذف
              </button>
            </>
          ) : null}
        </div>
      </div>

      {editing ? (
        <div className="mt-3">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={5}
            className={input}
            aria-label="ویرایش گزارش اقدامات"
          />
          <div className="mt-2 flex items-center gap-2">
            <button type="button" className={btn.primary} onClick={save} disabled={busy || !draft.trim()}>
              {busy ? "در حال ذخیره…" : "ذخیره"}
            </button>
            <button
              type="button"
              className={btn.secondary}
              onClick={() => {
                setEditing(false);
                setDraft(body);
                setError(null);
              }}
            >
              انصراف
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-wrap text-[13px] leading-7 text-text">{body}</p>
      )}

      {updatedLabel ? <p className="mt-2 text-[11px] text-text/40">ویرایش شده: {updatedLabel}</p> : null}
      <AttachmentList attachments={attachments} />
      {error ? (
        <p role="alert" className="mt-2 text-[12px] text-alarm">
          {error}
        </p>
      ) : null}
    </li>
  );
}
