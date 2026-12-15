import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MAX_UPLOAD_FILES = 10;
export const MAX_TOTAL_UPLOAD_BYTES = 24 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
  ".rtf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".zip",
  ".rar",
  ".7z",
]);

export class UploadValidationError extends Error {}

export function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
}

export type StoredFile = {
  storedName: string;
  originalName: string;
  mimeType: string;
  size: number;
};

function sanitizeOriginalName(name: string): string {
  const base = path.basename(name).replace(/[\u0000-\u001f\u007f"\\/;]/g, "_").trim();
  return (base || "file").slice(0, 180);
}

function safeExtension(name: string): string {
  const ext = path.extname(name).toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext) ? ext : "";
}

function matchesMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length === 0) return false;
  switch (ext) {
    case ".pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case ".png":
      return buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case ".jpg":
    case ".jpeg":
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case ".webp":
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case ".zip":
    case ".docx":
    case ".xlsx":
    case ".pptx":
      return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
    case ".doc":
    case ".xls":
    case ".ppt":
      return buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    case ".rar":
      return buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "Rar!";
    case ".7z":
      return buf.length >= 6 && buf.subarray(0, 6).equals(Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]));
    case ".txt":
    case ".csv":
    case ".rtf":
      return !buf.includes(0);
    default:
      return false;
  }
}

/** Validates extension, magic bytes, and total size before writing under a UUID name. */
export async function storeFiles(files: File[]): Promise<StoredFile[]> {
  const usable = files.filter((file) => file && file.size > 0);
  if (usable.length === 0) return [];
  if (usable.length > MAX_UPLOAD_FILES) {
    throw new UploadValidationError("تعداد فایل های پیوست نباید بیش از ۱۰ فایل باشد.");
  }

  let totalBytes = 0;
  const prepared: { storedName: string; originalName: string; size: number; data: Buffer }[] = [];

  for (const file of usable) {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new UploadValidationError(`حجم فایل «${sanitizeOriginalName(file.name)}» بیش از ۲۰ مگابایت است.`);
    }
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
      throw new UploadValidationError("مجموع حجم فایل های پیوست نباید بیش از ۲۴ مگابایت باشد.");
    }
    const ext = safeExtension(file.name);
    if (!ext) {
      throw new UploadValidationError(
        `نوع فایل «${sanitizeOriginalName(file.name)}» مجاز نیست. فقط فایل های اداری، تصویر، PDF و فشرده مجاز هستند.`,
      );
    }
    const data = Buffer.from(await file.arrayBuffer());
    if (!matchesMagicBytes(ext, data)) {
      throw new UploadValidationError(
        `محتوای فایل «${sanitizeOriginalName(file.name)}» با پسوند آن مطابقت ندارد.`,
      );
    }
    prepared.push({
      storedName: `${randomUUID()}${ext}`,
      originalName: sanitizeOriginalName(file.name),
      size: file.size,
      data,
    });
  }

  const dir = uploadDir();
  await mkdir(dir, { recursive: true });

  const stored: StoredFile[] = [];
  for (const item of prepared) {
    await writeFile(path.join(/*turbopackIgnore: true*/ dir, item.storedName), item.data);
    stored.push({
      storedName: item.storedName,
      originalName: item.originalName,
      mimeType: "application/octet-stream",
      size: item.size,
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
