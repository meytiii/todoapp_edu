"use client";

import { useRef, useState } from "react";
import { CloudUpload, FileText, X } from "lucide-react";
import { toFa } from "@/lib/jalali";

// Mirrors MAX_UPLOAD_BYTES / limits in src/lib/uploads.ts, which is server-only.
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 10;
const ALLOWED_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.png,.jpg,.jpeg,.webp,.zip,.rar,.7z";

function readableSize(bytes: number) {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return kb >= 1024 ? `${toFa(Math.round(kb / 102.4) / 10)} مگابایت` : `${toFa(kb)} کیلوبایت`;
}

export function FileDropzone({
  name = "attachments",
  id = "attachments",
  label = "پیوست ها (اختیاری)",
}: {
  name?: string;
  id?: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The form still submits one real file input; its FileList is rebuilt from the queue.
  function sync(next: File[]) {
    setFiles(next);
    const input = inputRef.current;
    if (!input) return;
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    input.files = transfer.files;
  }

  function add(incoming: File[]) {
    const tooBig = incoming.find((file) => file.size > MAX_BYTES);
    if (tooBig) {
      setError(`حجم فایل «${tooBig.name}» بیش از ۲۰ مگابایت است.`);
      return;
    }
    setError(null);
    const next = [...files];
    for (const file of incoming) {
      if (next.length >= MAX_FILES) {
        setError("حداکثر ۱۰ فایل قابل پیوست است.");
        sync(next);
        return;
      }
      if (!next.some((queued) => queued.name === file.name && queued.size === file.size)) next.push(file);
    }
    sync(next);
  }

  return (
    <div>
      <label className="mb-1 block text-[0.8125rem] font-medium text-text" htmlFor={id}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="file"
        accept={ALLOWED_ACCEPT}
        multiple
        className="hidden"
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? []);
          // Cleared before syncing, so the same file can be picked again after removal.
          event.target.value = "";
          add(picked);
        }}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label="بارگذاری فایل"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          add(Array.from(event.dataTransfer.files));
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed px-5 py-7 text-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
          dragging
            ? "-translate-y-0.5 border-gold bg-gold/10"
            : "border-line bg-surface hover:border-gold/60 hover:bg-hover"
        }`}
      >
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-[14px] border border-line bg-head text-gold transition-transform ${
            dragging ? "-translate-y-1 scale-110" : ""
          }`}
        >
          <CloudUpload size={22} strokeWidth={1.7} aria-hidden />
        </span>
        <span className="text-sm font-bold text-text">فایل ها را اینجا بکشید یا انتخاب کنید</span>
        <span className="text-xs text-text/50">حداکثر حجم هر فایل ۲۰ مگابایت</span>
        <span className="mt-1 rounded-full border border-line bg-surface px-4 py-1 text-xs font-medium text-text">
          انتخاب از سیستم
        </span>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-alarm">
          {error}
        </p>
      ) : null}

      {files.length > 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-text/50">
            {toFa(files.length)} فایل · {readableSize(files.reduce((sum, file) => sum + file.size, 0))}
          </p>
          {files.map((file) => (
            <div
              key={`${file.name}-${file.size}`}
              className="file-row flex items-center gap-3 rounded-[12px] border border-line bg-surface px-3 py-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-head text-text/50">
                <FileText size={15} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] text-text">{file.name}</span>
                <span className="block text-xs text-text/45">{readableSize(file.size)}</span>
              </span>
              <button
                type="button"
                aria-label={`حذف ${file.name}`}
                onClick={() => sync(files.filter((queued) => queued !== file))}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-text/40 transition-colors hover:bg-alarm/10 hover:text-alarm"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
