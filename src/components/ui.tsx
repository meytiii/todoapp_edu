import type { ReactNode } from "react";
import Image from "next/image";
import type { Priority, TaskStatus } from "@prisma/client";
import { toFa } from "@/lib/jalali";

export const btn = {
  primary:
    "inline-flex h-9 items-center justify-center gap-2 rounded-[6px] border border-ink bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-[#3a3a3a] disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex h-9 items-center justify-center gap-2 rounded-[6px] border border-line bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50",
  danger:
    "inline-flex h-9 items-center justify-center gap-2 rounded-[6px] border border-alarm bg-surface px-4 text-sm font-medium text-alarm transition-colors hover:bg-alarm hover:text-white disabled:cursor-not-allowed disabled:opacity-50",
  small:
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-line bg-surface px-3 text-[0.8125rem] font-medium text-text transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50",
  smallDanger:
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-alarm bg-surface px-3 text-[0.8125rem] font-medium text-alarm transition-colors hover:bg-alarm hover:text-white disabled:cursor-not-allowed disabled:opacity-50",
};

export const input =
  "w-full rounded-[6px] border border-line bg-surface px-3 py-2 text-sm text-text transition-colors placeholder:text-text/35 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

export const label = "mb-1 block text-sm font-medium text-text";

export const card = "rounded-[8px] border border-line bg-surface";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${card} ${className}`}>{children}</div>;
}

export function PageHeader({
  title,
  description,
  actions,
  bannerSrc,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  bannerSrc?: string;
}) {
  if (bannerSrc) {
    return (
      <div className="relative mb-6 flex flex-col overflow-hidden rounded-[8px] border border-line bg-[#f8f7f3] md:min-h-[152px] md:justify-center xl:min-h-[188px]">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 px-5 py-4 md:max-w-[52%] md:bg-gradient-to-l md:from-[#f8f7f3] md:via-[#f8f7f3]/90 md:to-transparent md:px-7 md:py-6">
          <div>
            <h1 className="text-[1.375rem] font-bold text-text">{title}</h1>
            {description ? <p className="mt-1 text-sm text-text/75">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        <div className="relative h-24 w-full shrink-0 border-t border-line/60 sm:h-28 md:pointer-events-none md:absolute md:inset-0 md:h-full md:border-t-0">
          <Image
            src={bannerSrc}
            alt=""
            width={1200}
            height={240}
            preload
            fetchPriority="high"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 1136px"
            className="h-full w-full object-cover object-left"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[1.375rem] font-bold text-text">{title}</h1>
        {description ? <p className="mt-1 text-sm text-text/60">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Field({
  label: text,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className={label} htmlFor={htmlFor}>
        {text}
        {required ? <span className="text-gold"> *</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[0.8125rem] text-text/50">{hint}</p> : null}
      {error ? <p className="mt-1 text-[0.8125rem] text-alarm">{error}</p> : null}
    </div>
  );
}

const statusStyles: Record<TaskStatus, string> = {
  TODO: "border border-line bg-surface text-text",
  IN_PROGRESS: "border border-gold bg-surface text-text",
  COMPLETED: "border border-ink bg-ink text-white",
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "انجام نشده",
  IN_PROGRESS: "در حال انجام",
  COMPLETED: "انجام شده",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex h-[24px] items-center rounded-full px-2.5 text-[0.8125rem] font-medium ${statusStyles[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "کم",
  MEDIUM: "متوسط",
  HIGH: "زیاد",
  URGENT: "فوری",
};

const priorityStyles: Record<Priority, string> = {
  LOW: "border border-line bg-surface text-text/70",
  MEDIUM: "border border-gold bg-surface text-text",
  HIGH: "border border-ink bg-surface text-text",
  URGENT: "border border-ink bg-ink text-white",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex h-[24px] items-center rounded-full px-2.5 text-[0.8125rem] font-medium ${priorityStyles[priority]}`}
    >
      اولویت {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function OverdueBadge() {
  return (
    <span className="overdue-badge inline-flex h-[24px] items-center rounded-full bg-alarm px-2.5 text-[0.8125rem] font-medium text-white">
      عقب افتاده
    </span>
  );
}

export function NeutralBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[24px] items-center rounded-full border border-line bg-surface px-2.5 text-[0.8125rem] text-text/70">
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <p className="text-base font-medium text-text">{title}</p>
      {description ? <p className="max-w-md text-sm text-text/55">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Stat({ label: text, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[0.8125rem] text-text/55">{text}</p>
      <p className="mt-1 text-[2rem] font-black leading-none text-text">{toFa(value)}</p>
      {hint ? <p className="mt-2 text-[0.8125rem] text-text/50">{hint}</p> : null}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full border-collapse text-right">
        <thead>
          <tr className="bg-head">
            {head.map((cell) => (
              <th
                key={cell}
                className="whitespace-nowrap px-4 py-2.5 text-sm font-medium text-text"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
