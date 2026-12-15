import { Paperclip } from "lucide-react";
import { toFa } from "@/lib/jalali";

export function AttachmentList({
  attachments,
}: {
  attachments: { id: string; originalName: string; size: number }[];
}) {
  if (attachments.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1.5">
      {attachments.map((attachment) => (
        <li key={attachment.id}>
          <a
            href={`/api/attachments/${attachment.id}`}
            className="inline-flex items-center gap-2 text-[0.8125rem] text-text/70 underline-offset-2 hover:text-text hover:underline"
          >
            <Paperclip size={13} className="text-text/40" aria-hidden />
            {attachment.originalName}
            <span className="text-text/40">({toFa(Math.max(1, Math.round(attachment.size / 1024)))} کیلوبایت)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
