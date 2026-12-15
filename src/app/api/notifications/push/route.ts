import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getVapidKeys, sendWebPushToUsers } from "@/lib/web-push";

const ALLOWED_PUSH_SUFFIXES = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "notify.windows.com",
  "push.apple.com",
];

function isAllowedPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

function isValidPushKeys(p256dh: string, auth: string): boolean {
  try {
    const pub = Buffer.from(p256dh, "base64url");
    const secret = Buffer.from(auth, "base64url");
    return pub.length === 65 && pub[0] === 0x04 && secret.length === 16;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نامعتبر است." }, { status: 401 });

  const endpoint = new URL(request.url).searchParams.get("endpoint")?.trim();
  const [keys, subscribedCount, currentSub] = await Promise.all([
    getVapidKeys(),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
    endpoint
      ? prisma.pushSubscription.findUnique({
          where: { endpoint },
          select: { userId: true },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    publicKey: keys.publicKey,
    subscribedCount,
    isCurrentSubscribed: currentSub?.userId === user.id,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نامعتبر است." }, { status: 401 });

  const payload = (await request.json().catch(() => null)) as {
    action?: string;
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  } | null;

  if (payload?.action === "test") {
    const result = await sendWebPushToUsers([user.id], {
      title: "برمک | اعلان آزمایشی",
      body: "اعلان مرورگر با موفقیت فعال است و در ویندوز نمایش داده می شود.",
      url: "/notifications",
      tag: "barmak-test",
    });
    return NextResponse.json({ ok: true, ...result });
  }

  const endpoint = payload?.endpoint?.trim() ?? "";
  const p256dh = payload?.keys?.p256dh?.trim() ?? "";
  const auth = payload?.keys?.auth?.trim() ?? "";
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "اطلاعات اشتراک اعلان معتبر نیست." }, { status: 400 });
  }
  if (!isAllowedPushEndpoint(endpoint) || !isValidPushKeys(p256dh, auth)) {
    return NextResponse.json({ error: "نشانی یا کلید اشتراک اعلان معتبر نیست." }, { status: 400 });
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { userId: user.id, p256dh, auth },
    create: { userId: user.id, endpoint, p256dh, auth },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نامعتبر است." }, { status: 401 });

  const payload = (await request.json().catch(() => null)) as { endpoint?: string } | null;
  const endpoint = payload?.endpoint?.trim();
  if (endpoint) {
    await prisma.pushSubscription.deleteMany({ where: { userId: user.id, endpoint } });
  }
  return NextResponse.json({ ok: true });
}
