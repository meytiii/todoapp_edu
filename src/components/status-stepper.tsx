import { Check } from "lucide-react";
import type { TaskStatus } from "@prisma/client";
import { STATUS_LABELS } from "@/components/ui";

const STEPS: TaskStatus[] = ["TODO", "IN_PROGRESS", "COMPLETED"];

export function StatusStepper({ status }: { status: TaskStatus }) {
  const currentIndex = STEPS.indexOf(status);

  return (
    <ol className="flex items-start" aria-label="وضعیت کار">
      {STEPS.map((step, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;
        return (
          <li
            key={step}
            className={`flex items-start ${index === STEPS.length - 1 ? "" : "flex-1"}`}
            aria-current={current ? "step" : undefined}
          >
            <span className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                  done
                    ? "stepper-check border border-gold bg-gold text-white"
                    : current
                      ? "stepper-current border-2 border-gold bg-surface text-gold"
                      : "border border-line bg-surface text-text/35"
                }`}
              >
                {done ? <Check size={14} strokeWidth={3} aria-hidden /> : index + 1}
              </span>
              <span
                className={`whitespace-nowrap text-xs ${
                  current ? "font-bold text-text" : done ? "text-text/70" : "text-text/40"
                }`}
              >
                {STATUS_LABELS[step]}
              </span>
            </span>
            {index === STEPS.length - 1 ? null : (
              <span
                aria-hidden
                className={`mt-3.5 h-px flex-1 ${index < currentIndex ? "bg-gold" : "bg-line"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
