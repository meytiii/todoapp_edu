import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatJalaliDateTime } from "@/lib/jalali";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/actions/notifications";
import { BrowserNotifyCard } from "@/components/browser-notify-card";
import { EmptyState, PageHeader, btn } from "@/components/ui";

export const metadata = { title: "اعلان ها" };

export default async function NotificationsPage() {
  const actor = await requireUser();
  const notifications = await prisma.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const unread = notifications.filter((notification) => !notification.isRead).length;

  return (
    <div>
      <PageHeader
        title="اعلان ها"
        description="رویدادهای کارها، یادآور مهلت و تنظیم اعلان مرورگر."
        bannerSrc="/images/notifications.webp"
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button type="submit" className={btn.secondary}>
                خواندن همه
              </button>
            </form>
          ) : null
        }
      />

      <BrowserNotifyCard />

      {notifications.length === 0 ? (
        <div className="rounded-[8px] border border-line bg-surface">
          <EmptyState
            title="اعلانی وجود ندارد"
            description="با ایجاد کار، ثبت گزارش اقدامات یا نزدیک شدن مهلت کارها، اعلان ها اینجا نمایش داده می شوند."
          />
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((notification) => {
            const isUrgent =
              notification.type === "TASK_OVERDUE" || notification.type === "TASK_DUE_SOON";
            return (
              <li
                key={notification.id}
                className={`rounded-[8px] border bg-surface p-4 ${
                  notification.isRead
                    ? "border-line"
                    : isUrgent
                      ? "border-alarm/50"
                      : "border-gold/60"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium text-text">
                      {!notification.isRead ? (
                        <span
                          className={`h-2 w-2 rounded-full ${isUrgent ? "bg-alarm" : "bg-gold"}`}
                          aria-label="خوانده نشده"
                        />
                      ) : null}
                      {notification.title}
                    </p>
                    <p className="mt-1 text-[0.8125rem] text-text/70">{notification.body}</p>
                    <p className="mt-1 text-xs text-text/65">
                      {formatJalaliDateTime(notification.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {notification.taskId ? (
                      <Link href={`/tasks/${notification.taskId}`} className={btn.small}>
                        مشاهده کار
                      </Link>
                    ) : null}
                    {!notification.isRead ? (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="id" value={notification.id} />
                        <button type="submit" className={btn.small}>
                          خوانده شد
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
