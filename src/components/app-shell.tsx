"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  ClipboardList,
  Eye,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCircle,
  Users,
  Building2,
  Layers,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { LogoMark } from "@/components/logo-mark";
import { LiveClock } from "@/components/live-clock";
import {
  enableBrowserNotifications,
  registerServiceWorker,
  showBrowserNotification,
  syncPushSubscription,
} from "@/lib/browser-push-client";
import { toFa } from "@/lib/jalali";

type NavItem = { href: string; label: string; icon: React.ElementType; badge?: number };

export type ShellUser = {
  fullName: string;
  personnelCode: string;
  roleLabel: string;
  role: string;
  departmentName: string | null;
  sectionName: string | null;
};

function navItems(user: ShellUser, unread: number): NavItem[] {
  if (user.role === "SUPERUSER") {
    return [
      { href: "/admin/users", label: "کاربران", icon: Users },
      { href: "/admin/departments", label: "ادارات", icon: Building2 },
      { href: "/admin/sections", label: "بخش ها", icon: Layers },
      { href: "/profile", label: "پروفایل", icon: UserCircle },
    ];
  }

  const items: NavItem[] = [
    { href: "/dashboard", label: "داشبورد", icon: LayoutDashboard },
    { href: "/tasks", label: "کارها", icon: ClipboardList },
  ];

  if (user.role === "SECTION_HEAD" || user.role === "DEPARTMENT_HEAD") {
    items.push({
      href: "/oversight",
      label: user.role === "DEPARTMENT_HEAD" ? "نظارت بر واحد" : "نظارت بر بخش",
      icon: Eye,
    });
  }

  items.push(
    { href: "/schedules", label: "زمان بندی ها", icon: CalendarClock },
    { href: "/notifications", label: "اعلان ها", icon: Bell, badge: unread },
    { href: "/profile", label: "پروفایل", icon: UserCircle },
  );

  return items;
}

export function AppShell({
  user,
  unread,
  logoSrc,
  serverNow,
  children,
}: {
  user: ShellUser;
  unread: number;
  logoSrc: string | null;
  /** Server clock in ms; the client keeps its own offset so every user shows the same time. */
  serverNow: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [liveUnread, setLiveUnread] = useState(unread);
  const [notifyPromptMode, setNotifyPromptMode] = useState<"default" | "denied" | null>(null);
  const seenIdsRef = useRef<Set<string> | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const items = navItems(user, liveUnread);

  useEffect(() => {
    setLiveUnread(unread);
  }, [unread]);

  useEffect(() => {
    if (user.role === "SUPERUSER" || typeof window === "undefined") return;

    function syncPromptState() {
      if (!window.isSecureContext || !("Notification" in window)) {
        setNotifyPromptMode(null);
        return;
      }
      if (Notification.permission === "granted") {
        setNotifyPromptMode(null);
        void syncPushSubscription();
        return;
      }
      void registerServiceWorker();
      try {
        window.localStorage.removeItem("barmak_notify_dismissed");
      } catch {
        // Ignore storage errors.
      }
      const dismissedThisSession =
        window.sessionStorage.getItem("barmak_notify_dismissed") === "1";
      setNotifyPromptMode(dismissedThisSession ? null : Notification.permission);
    }

    syncPromptState();
    window.addEventListener("barmak-notify-changed", syncPromptState);
    window.addEventListener("focus", syncPromptState);

    let active = true;

    async function pollNotifications() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/notifications/feed", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          unreadCount?: number;
          latestUnread?: { id: string; title: string; body: string; taskId: string | null }[];
        };
        if (typeof data.unreadCount === "number") {
          setLiveUnread(data.unreadCount);
        }
        const list = Array.isArray(data.latestUnread) ? data.latestUnread : [];
        if (seenIdsRef.current === null) {
          seenIdsRef.current = new Set(list.map((item) => item.id));
          return;
        }
        for (const item of list) {
          if (seenIdsRef.current.has(item.id)) continue;
          seenIdsRef.current.add(item.id);
          await showBrowserNotification({
            title: `برمک | ${item.title}`,
            body: item.body,
            url: item.taskId ? `/tasks/${item.taskId}` : "/notifications",
            tag: item.id,
            onNavigate: (url) => router.push(url),
          });
        }
      } catch {
        // Ignore transient offline/LAN polling errors.
      }
    }

    pollNotifications();
    const timer = setInterval(pollNotifications, 25_000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("barmak-notify-changed", syncPromptState);
      window.removeEventListener("focus", syncPromptState);
    };
  }, [user.role, router]);

  async function handlePromptEnable() {
    const res = await enableBrowserNotifications();
    if (res.permission === "granted") {
      setNotifyPromptMode(null);
    } else if (res.permission === "denied") {
      setNotifyPromptMode("denied");
    }
  }

  function handlePromptDismiss() {
    try {
      window.sessionStorage.setItem("barmak_notify_dismissed", "1");
    } catch {
      // Ignore storage errors.
    }
    setNotifyPromptMode(null);
  }

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));

  const brand = (
    <div className="flex min-w-0 items-center gap-2.5">
      {logoSrc ? (
        <LogoMark src={logoSrc} className="h-16 w-16 shrink-0 text-gold" />
      ) : (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[6px] border border-gold/70 text-[1.375rem] font-bold text-gold">
          ه
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <p className="text-base font-bold text-white">برمک</p>
        <p className="mt-0.5 whitespace-nowrap text-xs text-white/65">
          برنامه ریزی و مدیریت کارها
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory">
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-[264px] flex-col bg-ink transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
        aria-label="ناوبری اصلی"
      >
        <div className="relative flex items-center border-b border-white/10 px-4 py-4">
          {brand}
          <button
            type="button"
            className="absolute left-3 top-3 rounded-[4px] p-1 text-white/60 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="بستن منو"
          >
            <X size={18} />
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-[0.8125rem] text-white/50">واحد سازمانی</p>
          <p className="mt-0.5 text-sm text-white">{user.departmentName ?? "بدون اداره"}</p>
          {user.sectionName ? (
            <p className="text-[0.8125rem] text-white/60">{user.sectionName}</p>
          ) : null}
        </div>

        <div className="border-b border-white/10 px-5 py-3">
          <LiveClock serverNow={serverNow} />
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <ul className="space-y-1">
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-white/10 font-medium text-white"
                        : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon size={16} strokeWidth={1.8} className={active ? "text-gold" : ""} />
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold text-text">
                        {toFa(item.badge)}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[0.8125rem] font-bold text-white">
              {user.fullName.slice(0, 1)}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm text-white">{user.fullName}</p>
              <p className="text-xs text-white/50">
                {user.roleLabel} · کد {toFa(user.personnelCode)}
              </p>
            </div>
          </div>
          <form action={logoutAction} className="mt-3">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-white/15 py-1.5 text-[0.8125rem] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut size={14} />
              خروج از حساب
            </button>
          </form>
        </div>
      </aside>

      {open ? (
        <button
          type="button"
          aria-label="بستن منو"
          className="fixed inset-0 z-30 bg-text/35 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <div className="lg:mr-[264px]">
        <div className="flex items-center justify-between border-b border-line bg-ivory px-4 py-3 lg:hidden">
          <button
            type="button"
            className="flex items-center gap-2 text-sm text-text"
            onClick={() => setOpen(true)}
            aria-label="باز کردن منو"
          >
            <Menu size={18} />
            منو
          </button>
          <Link href="/notifications" className="relative text-text" aria-label="اعلان ها">
            <Bell size={18} />
            {liveUnread > 0 ? (
              <span className="absolute -left-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-alarm px-1 text-[0.6875rem] font-bold text-white">
                {toFa(liveUnread)}
              </span>
            ) : null}
          </Link>
        </div>

        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8">
          {notifyPromptMode ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-gold/60 bg-surface px-4 py-3">
              <p className="text-[0.8125rem] text-text">
                {notifyPromptMode === "denied"
                  ? "اعلان مرورگر مسدود است. برای دریافت اعلان کارها، از آیکن کنار نوار آدرس دسترسی Notifications را روی Allow بگذارید."
                  : "برای نمایش فوری اعلان کارها و گزارش ها در ویندوز، اعلان مرورگر را فعال کنید."}
              </p>
              <div className="flex items-center gap-2">
                {notifyPromptMode === "default" ? (
                  <button
                    type="button"
                    onClick={handlePromptEnable}
                    className="inline-flex h-8 items-center justify-center rounded-[6px] border border-ink bg-ink px-3 text-[0.8125rem] font-medium text-white transition-colors hover:bg-[#3a3a3a]"
                  >
                    فعال سازی اعلان
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handlePromptDismiss}
                  className="inline-flex h-8 items-center justify-center rounded-[6px] border border-line bg-surface px-3 text-[0.8125rem] font-medium text-text transition-colors hover:bg-hover"
                >
                  فعلا نه
                </button>
              </div>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}

export function BrandMark({ logoSrc }: { logoSrc: string | null }) {
  if (logoSrc) {
    return <LogoMark src={logoSrc} className="h-24 w-24 text-gold sm:h-28 sm:w-28" />;
  }
  return (
    <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[8px] border border-gold bg-surface text-[1.625rem] font-bold text-gold sm:h-28 sm:w-28">
      <Shield size={42} strokeWidth={1.5} aria-hidden="true" />
    </div>
  );
}
