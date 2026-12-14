import { existsSync } from "node:fs";
import path from "node:path";

/** Local logo slot: logo.png, then logo.webp, else null (a minimal emblem is rendered). */
export function getLogoSrc() {
  const dir = path.join(process.cwd(), "public", "images");
  for (const file of ["logo.png", "logo.webp"]) {
    if (existsSync(path.join(dir, file))) return `/images/${file}`;
  }
  return null;
}
