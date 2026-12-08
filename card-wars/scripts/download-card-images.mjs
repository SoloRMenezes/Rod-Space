import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const cards = JSON.parse(await fs.readFile("assets/data/card-database.json", "utf8"));
await fs.mkdir("assets/cards/database", { recursive: true });

let nextIndex = 0;
let downloaded = 0;
async function worker() {
  while (nextIndex < cards.length) {
    const card = cards[nextIndex++];
    try {
      await fs.access(card.image);
      continue;
    } catch {}
    const response = await fetch(card.sourceImage);
    if (!response.ok) throw new Error(`${response.status} ${card.sourceImage}`);
    const sourcePath = `${card.image}.source`;
    try {
      await fs.writeFile(sourcePath, Buffer.from(await response.arrayBuffer()));
      await execFileAsync("cwebp", ["-quiet", "-q", "82", "-m", "6", sourcePath, "-o", card.image]);
    } finally {
      await fs.rm(sourcePath, { force: true });
    }
    downloaded += 1;
    if (downloaded % 50 === 0) console.log(`Downloaded ${downloaded} images...`);
  }
}

await Promise.all(Array.from({ length: 16 }, worker));
console.log(`Finished. Downloaded ${downloaded}; ${cards.length} database images are available locally.`);
