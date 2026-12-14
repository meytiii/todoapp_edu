"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  children,
}: {
  user: ShellUser;
  unread: number;
  logoSrc: string | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const items = navItems(user, unread);

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));

  const brand = (
    <div className="flex items-center gap-3">
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc} alt="لوگوی سازمان" className="h-8 w-auto max-w-[150px] object-contain" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-gold/70 text-[15px] font-bold text-gold">
          ه
        </span>
      )}
      <div className="leading-tight">
        <p className="text-[13px] font-bold text-white">سامانه مدیریت کارها</p>
        <p className="text-[11px] text-white/50">اداره کل آموزش و پرورش استان همدان</p>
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
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          {brand}
          <button
            type="button"
            className="text-white/60 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="بستن منو"
          >
            <X size={18} />
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-[12px] text-white/50">واحد سازمانی</p>
          <p className="mt-0.5 text-[13px] text-white">{user.departmentName ?? "بدون اداره"}</p>
          {user.sectionName ? (
            <p className="text-[12px] text-white/60">{user.sectionName}</p>
          ) : null}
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
                    className={`flex items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-[13px] transition-colors ${
                      active
                        ? "border-r-2 border-gold bg-white/10 font-medium text-white"
                        : "border-r-2 border-transparent text-white/70 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon size={16} strokeWidth={1.8} />
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-text">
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
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[12px] font-bold text-white">
              {user.fullName.slice(0, 1)}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] text-white">{user.fullName}</p>
              <p className="text-[11px] text-white/50">
                {user.roleLabel} · کد {toFa(user.personnelCode)}
              </p>
            </div>
          </div>
          <form action={logoutAction} className="mt-3">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-white/15 py-1.5 text-[12px] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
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
            className="flex items-center gap-2 text-[13px] text-text"
            onClick={() => setOpen(true)}
            aria-label="باز کردن منو"
          >
            <Menu size={18} />
            منو
          </button>
          <Link href="/notifications" className="relative text-text" aria-label="اعلان ها">
            <Bell size={18} />
            {unread > 0 ? (
              <span className="absolute -left-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-alarm px-1 text-[10px] font-bold text-white">
                {toFa(unread)}
              </span>
            ) : null}
          </Link>
        </div>

        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

export function BrandMark({ logoSrc }: { logoSrc: string | null }) {
  if (logoSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logoSrc} alt="لوگوی سازمان" className="mx-auto h-14 w-auto max-w-[200px] object-contain" />
    );
  }
  return (
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[8px] border border-gold bg-surface text-[24px] font-bold text-gold">
      <Shield size={26} strokeWidth={1.6} />
    </div>
  );
}
