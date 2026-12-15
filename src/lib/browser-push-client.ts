"use client";

export type EnableBrowserResult = {
  ok: boolean;
  permission: NotificationPermission | "unsupported";
  pushSubscribed: boolean;
  insecureContext?: boolean;
  pushUnavailable?: boolean;
};

function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === "undefined" ||
    !window.isSecureContext ||
    !("serviceWorker" in navigator)
  ) {
    return null;
  }
  try {
    await navigator.serviceWorker.register("/sw.js");
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function syncPushSubscription(): Promise<{
  pushSubscribed: boolean;
  pushUnavailable: boolean;
}> {
  const registration = await registerServiceWorker();
  if (!registration || !("PushManager" in window)) {
    return { pushSubscribed: false, pushUnavailable: true };
  }

  try {
    const infoRes = await fetch("/api/notifications/push", { cache: "no-store" });
    if (!infoRes.ok) return { pushSubscribed: false, pushUnavailable: true };
    const { publicKey } = (await infoRes.json()) as { publicKey: string };

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const subJson = subscription.toJSON();
    const saveRes = await fetch("/api/notifications/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subJson.endpoint, keys: subJson.keys }),
    });
    return { pushSubscribed: saveRes.ok, pushUnavailable: !saveRes.ok };
  } catch {
    return { pushSubscribed: false, pushUnavailable: true };
  }
}

export async function enableBrowserNotifications(): Promise<EnableBrowserResult> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { ok: false, permission: "unsupported", pushSubscribed: false };
  }
  if (!window.isSecureContext) {
    return {
      ok: false,
      permission: Notification.permission,
      pushSubscribed: false,
      insecureContext: true,
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    window.dispatchEvent(new Event("barmak-notify-changed"));
    return { ok: false, permission, pushSubscribed: false };
  }

  const { pushSubscribed, pushUnavailable } = await syncPushSubscription();
  window.dispatchEvent(new Event("barmak-notify-changed"));
  return { ok: true, permission, pushSubscribed, pushUnavailable };
}

export async function showBrowserNotification(input: {
  title: string;
  body: string;
  url: string;
  tag?: string;
  onNavigate?: (url: string) => void;
}) {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  const registration = await registerServiceWorker();
  if (registration) {
    try {
      await registration.showNotification(input.title, {
        body: input.body,
        icon: "/icons/icon-192x192.png",
        badge: "/icons/icon-192x192.png",
        dir: "rtl",
        lang: "fa",
        tag: input.tag,
        data: { url: input.url },
      });
      return;
    } catch {
      // Fall back to direct window Notification below.
    }
  }

  const toast = new Notification(input.title, {
    body: input.body,
    icon: "/icons/icon-192x192.png",
    tag: input.tag,
  });
  toast.onclick = () => {
    window.focus();
    if (input.onNavigate) input.onNavigate(input.url);
    else window.location.assign(input.url);
  };
}
