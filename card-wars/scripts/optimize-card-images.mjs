import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const databaseDirectory = path.resolve("assets/cards/database");
const textExtensions = new Set([".css", ".html", ".js", ".json", ".mjs"]);
const imageExtensions = new Set([".jpg", ".jpeg", ".png"]);
const entries = await fs.readdir(databaseDirectory, { withFileTypes: true });
const originals = entries
  .filter((entry) => entry.isFile() && imageExtensions.has(path.extname(entry.name).toLowerCase()))
  .map((entry) => entry.name);
const stemCounts = new Map();
for (const filename of originals) {
  const stem = path.basename(filename, path.extname(filename));
  stemCounts.set(stem, (stemCounts.get(stem) || 0) + 1);
}
const pathReplacements = new Map();
let originalBytes = 0;
let optimizedBytes = 0;

for (const filename of originals) {
  const source = path.join(databaseDirectory, filename);
  const extension = path.extname(filename).slice(1).toLowerCase();
  const stem = path.basename(filename, path.extname(filename));
  const uniqueStem = stemCounts.get(stem) > 1 ? `${stem}-${extension}` : stem;
  const outputName = `${uniqueStem}.webp`;
  const output = path.join(databaseDirectory, outputName);
  const temporary = `${output}.tmp`;
  const repaired = `${output}.repaired.png`;
  try {
    try {
      await execFileAsync("cwebp", ["-quiet", "-q", "82", "-m", "6", source, "-o", temporary]);
    } catch (error) {
      if (path.extname(filename).toLowerCase() !== ".png") throw error;
      await execFileAsync("sips", ["-s", "format", "png", source, "--out", repaired]);
      await execFileAsync("cwebp", ["-quiet", "-q", "82", "-m", "6", repaired, "-o", temporary]);
    }
    await fs.rename(temporary, output);
  } catch (error) {
    await fs.rm(temporary, { force: true });
    throw new Error(`Could not convert ${filename}: ${error.message}`);
  } finally {
    await fs.rm(repaired, { force: true });
  }
  originalBytes += (await fs.stat(source)).size;
  optimizedBytes += (await fs.stat(output)).size;
  pathReplacements.set(`assets/cards/database/${filename}`, `assets/cards/database/${outputName}`);
}

async function updateReferences(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await updateReferences(target);
      continue;
    }
    if (!entry.isFile() || !textExtensions.has(path.extname(entry.name).toLowerCase())) continue;
    let content = await fs.readFile(target, "utf8");
    let changed = false;
    for (const [oldPath, newPath] of pathReplacements) {
      if (!content.includes(oldPath)) continue;
      content = content.replaceAll(oldPath, newPath);
      changed = true;
    }
    if (changed) await fs.writeFile(target, content);
  }
}

await updateReferences(path.resolve("."));
for (const filename of originals) await fs.rm(path.join(databaseDirectory, filename));

const savedBytes = originalBytes - optimizedBytes;
console.log(`Converted ${originals.length} images; saved ${(savedBytes / 1024 / 1024).toFixed(1)} MB (${(savedBytes / originalBytes * 100).toFixed(1)}%).`);
