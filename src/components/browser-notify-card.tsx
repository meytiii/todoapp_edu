"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Check, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  enableBrowserNotifications,
  registerServiceWorker,
  showBrowserNotification,
  syncPushSubscription,
} from "@/lib/browser-push-client";
import { btn } from "@/components/ui";

export function BrowserNotifyCard() {
  const router = useRouter();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [secureContext, setSecureContext] = useState(true);
  const [pushActive, setPushActive] = useState(false);
  const [pushUnavailable, setPushUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setSecureContext(window.isSecureContext);
    setPermission(Notification.permission);

    if (window.isSecureContext && Notification.permission === "granted") {
      syncPushSubscription().then((res) => {
        setPushActive(res.pushSubscribed);
        setPushUnavailable(res.pushUnavailable);
      });
    } else if (window.isSecureContext) {
      void registerServiceWorker();
    }
  }, []);

  async function handleEnable() {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await enableBrowserNotifications();
      setPermission(result.permission);
      setPushActive(result.pushSubscribed);
      setPushUnavailable(Boolean(result.pushUnavailable));

      if (result.insecureContext) {
        setFeedback(
          "مرورگر روی آدرس HTTP غیر از localhost اجازه اعلان نمی دهد. برای فعال سازی، سایت را با HTTPS یا localhost باز کنید.",
        );
        return;
      }
      if (result.permission === "granted") {
        setFeedback(
          result.pushSubscribed
            ? "اعلان مرورگر و سرویس پس زمینه Web Push با موفقیت فعال شد."
            : "اعلان مرورگر فعال شد. تا زمانی که مرورگر یا تب سامانه باز باشد اعلان ها در ویندوز نمایش داده می شوند.",
        );
      } else if (result.permission === "denied") {
        setFeedback(
          "دسترسی اعلان در مرورگر مسدود شده است. روی آیکن قفل کنار نوار آدرس کلیک کنید و گزینه Notifications را روی Allow بگذارید.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setFeedback(null);
    try {
      let pushed = false;
      if (pushActive) {
        const res = await fetch("/api/notifications/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "test" }),
        });
        if (res.ok) {
          const data = (await res.json()) as { sent?: number };
          pushed = (data.sent ?? 0) > 0;
        }
      }
      if (!pushed) {
        await showBrowserNotification({
          title: "برمک | اعلان آزمایشی",
          body: "اعلان مرورگر فعال است و پیام ها در نوار اعلان ویندوز نمایش داده می شوند.",
          url: "/notifications",
          tag: "barmak-test",
          onNavigate: (url) => router.push(url),
        });
      }
      setFeedback("اعلان آزمایشی ارسال شد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-6 rounded-[8px] border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2 text-base font-bold text-text">
            <Bell size={17} className="text-gold" aria-hidden />
            اعلان مرورگر و دسکتاپ ویندوز
          </h2>
          <p className="mt-1 text-sm text-text/75">
            با فعال کردن مجوز اعلان مرورگر، اعلان کارهای جدید، دعوت به کار گروهی، ثبت گزارش اقدامات و نزدیک شدن یا گذشتن مهلت ها از طریق مرورگر در ویندوز نمایش داده می شوند.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permission === "granted" ? (
            <>
              <span className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-line bg-head px-3 text-[0.8125rem] font-medium text-text">
                <Check size={14} className="text-gold" aria-hidden />
                {pushActive ? "اعلان مرورگر و پس زمینه فعال است" : "اعلان مرورگر فعال است"}
              </span>
              <button
                type="button"
                onClick={handleTest}
                disabled={busy}
                className={btn.secondary}
              >
                <Send size={14} aria-hidden />
                ارسال اعلان آزمایشی
              </button>
            </>
          ) : permission === "denied" ? (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-alarm/40 bg-alarm/5 px-3 text-[0.8125rem] font-medium text-alarm">
              <BellOff size={14} aria-hidden />
              اعلان در مرورگر مسدود شده است
            </span>
          ) : permission === "unsupported" ? (
            <span className="inline-flex h-9 items-center rounded-[6px] border border-line bg-head px-3 text-[0.8125rem] text-text/70">
              این مرورگر از اعلان دسکتاپ پشتیبانی نمی کند
            </span>
          ) : (
            <button
              type="button"
              onClick={handleEnable}
              disabled={busy || !secureContext}
              className={btn.primary}
            >
              <Bell size={14} aria-hidden />
              فعال سازی اعلان مرورگر
            </button>
          )}
        </div>
      </div>

      {!secureContext ? (
        <p className="mt-3 rounded-[6px] border border-gold/50 bg-gold/10 px-3 py-2 text-[0.8125rem] text-text">
          مرورگرها برای نمایش اعلان روی شبکه داخلی نیاز به HTTPS یا آدرس localhost دارند. در شبکه داخلی بدون HTTPS، مدیر سیستم می تواند HTTPS راه اندازی کند یا آدرس سامانه را در تنظیمات{" "}
          <span dir="ltr" className="font-mono font-medium">
            edge://flags/#unsafely-treat-insecure-origin-as-secure
          </span>{" "}
          در مرورگر Edge/Chrome مجاز کند.
        </p>
      ) : null}

      {permission === "granted" && pushUnavailable ? (
        <p className="mt-3 text-[0.8125rem] text-text/70">
          سرویس Web Push پس زمینه مرورگر در این شبکه در دسترس نیست (برای دریافت اعلان هنگام بسته بودن کامل تب ها، اتصال اینترنت به سرویس پوش مرورگر و HTTPS لازم است)، اما تا زمانی که مرورگر یا تب سامانه باز باشد اعلان های ویندوز نمایش داده می شوند.
        </p>
      ) : null}

      {permission === "denied" ? (
        <p className="mt-3 text-[0.8125rem] text-text/75">
          برای فعال سازی مجدد، روی آیکن تنظیمات/قفل کنار آدرس سایت در بالای مرورگر کلیک کنید و دسترسی Notifications را به Allow تغییر دهید، سپس صفحه را تازه سازی کنید.
        </p>
      ) : null}

      {feedback ? (
        <p
          role="status"
          className="mt-3 rounded-[6px] border border-line bg-head px-3 py-2 text-[0.8125rem] text-text"
        >
          {feedback}
        </p>
      ) : null}
    </section>
  );
}
