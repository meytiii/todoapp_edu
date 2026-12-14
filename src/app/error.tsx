"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-10">
      <div className="w-full max-w-[440px] rounded-[8px] border border-line bg-surface p-8 text-center">
        <h1 className="text-[16px] font-bold text-text">خطایی رخ داد</h1>
        <p className="mt-2 text-[13px] leading-7 text-text/60">
          انجام این عملیات ممکن نشد. دوباره تلاش کنید؛ اگر مشکل ادامه داشت با مدیر سیستم تماس بگیرید.
        </p>
        {error.digest ? (
          <p className="mt-2 text-[11px] text-text/40" dir="ltr">
            {error.digest}
          </p>
        ) : null}
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-9 items-center justify-center rounded-[6px] border border-ink bg-ink px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#3a3a3a]"
          >
            تلاش دوباره
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-[13px] font-medium text-text transition-colors hover:bg-hover"
          >
            بازگشت به داشبورد
          </Link>
        </div>
      </div>
    </div>
  );
}
