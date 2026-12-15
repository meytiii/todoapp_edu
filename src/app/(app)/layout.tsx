import { ROLE_LABELS, requireUser } from "@/lib/auth";
import { unreadNotificationCount } from "@/lib/notify";
import { getLogoSrc } from "@/lib/logo";
import { runSchedulerSafely } from "@/lib/runner";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await runSchedulerSafely();
  const unread = await unreadNotificationCount(user.id);

  return (
    <AppShell
      logoSrc={getLogoSrc()}
      unread={unread}
      serverNow={Date.now()}
      user={{
        fullName: user.fullName,
        personnelCode: user.personnelCode,
        role: user.role,
        roleLabel: ROLE_LABELS[user.role],
        departmentName: user.departmentName,
        sectionName: user.sectionName,
      }}
    >
      {children}
    </AppShell>
  );
}
