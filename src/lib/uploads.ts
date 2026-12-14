import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
}

export type StoredFile = {
  storedName: string;
  originalName: string;
  mimeType: string;
  size: number;
};

function safeExtension(name: string) {
  const ext = path.extname(name).toLowerCase();
  return /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : "";
}

/** Writes optional files to disk under a UUID name; the original name is only kept in the database. */
export async function storeFiles(files: File[]): Promise<StoredFile[]> {
  const usable = files.filter((file) => file && file.size > 0);
  if (usable.length === 0) return [];

  const dir = uploadDir();
  await mkdir(dir, { recursive: true });

  const stored: StoredFile[] = [];
  for (const file of usable) {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error(`حجم فایل «${file.name}» بیش از ۲۰ مگابایت است.`);
    }
    const storedName = `${randomUUID()}${safeExtension(file.name)}`;
    await writeFile(path.join(/*turbopackIgnore: true*/ dir, storedName), Buffer.from(await file.arrayBuffer()));
    stored.push({
      storedName,
      originalName: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
    });
  }
  return stored;
}

export function attachmentRows(
  files: StoredFile[],
  uploadedById: string,
  parent: { taskId?: string; workLogId?: string },
) {
  return files.map((file) => ({ ...file, uploadedById, ...parent }));
}
