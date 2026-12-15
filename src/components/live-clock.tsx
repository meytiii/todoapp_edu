"use client";

import { useEffect, useRef, useState } from "react";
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

export function LiveClock({ serverNow, className = "" }: { serverNow: number; className?: string }) {
  // The server's clock wins: a workstation whose clock is hours off still shows the same time
  // as everyone else, and the offset is re-taken whenever the layout re-renders.
  // shortcut: a tab left open for days drifts with the client clock; add a periodic resync
  // against a tiny /api/time route if that ever matters.
  const offset = useRef(serverNow - Date.now());
  const [now, setNow] = useState<ReturnType<typeof tehranNow> | null>(null);

  useEffect(() => {
    offset.current = serverNow - Date.now();
  }, [serverNow]);

  useEffect(() => {
    const tick = () => setNow(tehranNow(new Date(Date.now() + offset.current)));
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
