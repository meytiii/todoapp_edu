import "server-only";
import { generateKeyPairSync } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  base64UrlToBuffer,
  buildVapidAuthHeader,
  encryptWebPushPayload,
} from "@/lib/web-push-crypto";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

type VapidKeys = {
  publicKey: string;
  privateKeyPem: string;
};

const VAPID_PUBLIC_SETTING = "vapid_public_key";
const VAPID_PRIVATE_SETTING = "vapid_private_key";

/** Ensures a persistent P-256 VAPID keypair exists (env override or auto-stored in AppSetting). */
export async function getVapidKeys(): Promise<VapidKeys> {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKeyPem: envPriv };
  }

  const rows = await prisma.appSetting.findMany({
    where: { key: { in: [VAPID_PUBLIC_SETTING, VAPID_PRIVATE_SETTING] } },
  });
  const pubRow = rows.find((r) => r.key === VAPID_PUBLIC_SETTING);
  const privRow = rows.find((r) => r.key === VAPID_PRIVATE_SETTING);
  if (pubRow && privRow) {
    return { publicKey: pubRow.value, privateKeyPem: privRow.value };
  }

  const { publicKey: pubKeyObj, privateKey: privKeyObj } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const jwk = pubKeyObj.export({ format: "jwk" }) as { x?: string; y?: string };
  if (!jwk.x || !jwk.y) throw new Error("Failed to export VAPID public key");
  const rawPublic = Buffer.concat([
    Buffer.from([0x04]),
    base64UrlToBuffer(jwk.x),
    base64UrlToBuffer(jwk.y),
  ]);
  const publicKey = rawPublic.toString("base64url");
  const privateKeyPem = privKeyObj.export({ format: "pem", type: "pkcs8" }).toString();

  await prisma.$transaction([
    prisma.appSetting.upsert({
      where: { key: VAPID_PUBLIC_SETTING },
      update: {},
      create: { key: VAPID_PUBLIC_SETTING, value: publicKey },
    }),
    prisma.appSetting.upsert({
      where: { key: VAPID_PRIVATE_SETTING },
      update: {},
      create: { key: VAPID_PRIVATE_SETTING, value: privateKeyPem },
    }),
  ]);

  const saved = await prisma.appSetting.findMany({
    where: { key: { in: [VAPID_PUBLIC_SETTING, VAPID_PRIVATE_SETTING] } },
  });
  return {
    publicKey: saved.find((r) => r.key === VAPID_PUBLIC_SETTING)?.value ?? publicKey,
    privateKeyPem: saved.find((r) => r.key === VAPID_PRIVATE_SETTING)?.value ?? privateKeyPem,
  };
}

export async function sendWebPushToUsers(
  userIds: string[],
  payload: PushPayload,
): Promise<{ sent: number; failed: number }> {
  const uniqueIds = [...new Set(userIds)].filter(Boolean);
  if (uniqueIds.length === 0) return { sent: 0, failed: 0 };

  const subs = await prisma.pushSubscription.findMany({
    where: { userId: { in: uniqueIds } },
  });
  if (subs.length === 0) return { sent: 0, failed: 0 };

  const { publicKey, privateKeyPem } = await getVapidKeys();
  const bodyJson = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        const encrypted = encryptWebPushPayload(bodyJson, sub.p256dh, sub.auth);
        const authorization = buildVapidAuthHeader(sub.endpoint, publicKey, privateKeyPem);
        const res = await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            Authorization: authorization,
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            TTL: "86400",
            Urgency: "high",
          },
          body: new Uint8Array(encrypted),
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 404 || res.status === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          failed += 1;
          return;
        }
        if (res.ok) {
          sent += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    }),
  );

  return { sent, failed };
}
