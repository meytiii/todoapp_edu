import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-10">
      <div className="w-full max-w-[420px] rounded-[8px] border border-line bg-surface p-8 text-center">
        <p className="text-[28px] font-black leading-none text-text">۴۰۴</p>
        <h1 className="mt-3 text-[16px] font-bold text-text">صفحه مورد نظر پیدا نشد</h1>
        <p className="mt-2 text-[13px] leading-7 text-text/60">
          نشانی وارد شده وجود ندارد یا دسترسی به آن برای شما مجاز نیست.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center justify-center rounded-[6px] border border-ink bg-ink px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#3a3a3a]"
          >
            بازگشت به داشبورد
          </Link>
          <Link
            href="/tasks"
            className="inline-flex h-9 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-[13px] font-medium text-text transition-colors hover:bg-hover"
          >
            فهرست کارها
          </Link>
        </div>
      </div>
    </div>
  );
}
