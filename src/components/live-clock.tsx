"use client";

import { useEffect, useState } from "react";
import { JALALI_MONTHS, WEEKDAYS, jalaliParts, persianWeekday, toFa } from "@/lib/jalali";

const TZ = "Asia/Tehran";

function tehranNow(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const day = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))));
  const { jy, jm, jd } = jalaliParts(day);

  return {
    time: [get("hour"), get("minute"), get("second")],
    date: `${WEEKDAYS[persianWeekday(day)]} ${toFa(jd)} ${JALALI_MONTHS[jm - 1]} ${toFa(jy)}`,
  };
}

export function LiveClock({ className = "" }: { className?: string }) {
  // Rendered on the client only: the server's clock and the browser's are not the same instant.
  const [now, setNow] = useState<ReturnType<typeof tehranNow> | null>(null);

  useEffect(() => {
    const tick = () => setNow(tehranNow(new Date()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!now) return <div className={`h-[22px] ${className}`} aria-hidden />;

  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <span dir="ltr" className="flex items-center text-sm font-bold tabular-nums text-white">
        {now.time.map((part, index) => (
          <span key={index} className="flex items-center">
            {index > 0 ? <span className="clock-colon px-[1px] text-gold">:</span> : null}
            {part.split("").map((digit, position) => (
              <span key={`${index}-${position}`} className="clock-digit">
                <span key={digit} className="clock-digit-item">
                  {toFa(digit)}
                </span>
              </span>
            ))}
          </span>
        ))}
      </span>
      <span className="text-xs text-white/50">{now.date}</span>
    </div>
  );
}
