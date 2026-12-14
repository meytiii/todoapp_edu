// Fails when a half-space (ZWNJ, U+200C) sneaks into Persian UI copy.
// DESIGN_SYSTEM.md §6 requires a full space instead.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOTS = ["src", "prisma"];
const EXTENSIONS = new Set([".ts", ".tsx", ".md"]);
const ZWNJ = "‌";

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (EXTENSIONS.has(path.extname(entry.name))) files.push(full);
  }
  return files;
}

const hits = [];
for (const root of ROOTS) {
  for (const file of await walk(root)) {
    const lines = (await readFile(file, "utf8")).split("\n");
    lines.forEach((line, index) => {
      if (line.includes(ZWNJ)) hits.push(`${file}:${index + 1}`);
    });
  }
}

if (hits.length > 0) {
  console.error(`نیم فاصله (ZWNJ) در ${hits.length} مورد یافت شد:`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
console.log("check:zwnj ok — no ZWNJ found.");
