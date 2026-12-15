"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";

// Same box as `input` in ui.tsx, plus room on the left for the eye button.
const field =
  "w-full rounded-[6px] border border-line bg-surface py-2 pl-9 pr-3 text-sm text-text transition-colors placeholder:text-text/35 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

const LEVELS = ["خیلی ضعیف", "ضعیف", "متوسط", "خوب", "قوی"];
const TONES = ["bg-alarm", "bg-alarm", "bg-gold", "bg-gold", "bg-ink"];

function strength(value: string) {
  if (/^\d+$/.test(value)) return 1;
  const rules = [
    value.length >= 8,
    value.length >= 12,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;
  return Math.max(1, Math.min(4, rules));
}

export function PasswordInput({
  className = "",
  showStrength = false,
  onChange,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { showStrength?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const level = strength(value);

  return (
    <div>
      <div className="relative">
        <input
          {...props}
          type={visible ? "text" : "password"}
          onChange={(event) => {
            setValue(event.target.value);
            onChange?.(event);
          }}
          className={`${field} ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
          aria-pressed={visible}
          className="absolute left-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-text/40 transition-colors hover:text-text focus:outline-none focus:ring-2 focus:ring-gold/30"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {showStrength && value ? (
        <div className="mt-1.5">
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 flex-1 rounded-full ${step <= level ? TONES[level] : "bg-line"}`}
              />
            ))}
          </div>
          <p aria-live="polite" className="mt-1 text-[0.75rem] text-text/55">
            قدرت رمز: {LEVELS[level]}
          </p>
        </div>
      ) : null}
    </div>
  );
}
