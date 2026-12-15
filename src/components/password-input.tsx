"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";

// Same box as `input` in ui.tsx, plus room on the left for the eye button.
const field =
  "w-full rounded-[6px] border border-line bg-surface py-2 pl-9 pr-3 text-[13px] text-text transition-colors placeholder:text-text/35 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

export function PasswordInput({
  className = "",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${field} ${className}`} />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
        aria-pressed={visible}
        className="absolute left-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-text/40 transition-colors hover:text-text focus:outline-none focus:ring-2 focus:ring-gold/30"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
