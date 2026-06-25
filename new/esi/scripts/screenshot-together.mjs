import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve("public/screenshots/chapters");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";

const shots = [
  { label: "together-sync-1-shared", chapterIndex: 1, beatFrac: 0.05 },
  { label: "together-sync-2-alex-edits", chapterIndex: 1, beatFrac: 0.32 },
  { label: "together-sync-3-traveling", chapterIndex: 1, beatFrac: 0.55 },
  { label: "together-sync-4-same", chapterIndex: 1, beatFrac: 0.88 },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(60_000);

await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".esi-landing__stories-track", { timeout: 60_000 });
await page.waitForTimeout(1200);

for (const { label, chapterIndex, beatFrac } of shots) {
  await page.evaluate(
    ({ chapterIndex, beatFrac }) => {
      const track = document.querySelector(".esi-landing__stories-track");
      if (!track) return;
      const total = 3;
      const scrollable = track.clientHeight - window.innerHeight;
      const top = track.offsetTop + ((chapterIndex + beatFrac) / total) * scrollable;
      window.scrollTo({ top, behavior: "instant" });
      window.dispatchEvent(new Event("scroll"));
    },
    { chapterIndex, beatFrac },
  );

  await page.waitForTimeout(1800);

  const file = path.join(OUT, `${label}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`saved ${file}`);
}

await browser.close();
