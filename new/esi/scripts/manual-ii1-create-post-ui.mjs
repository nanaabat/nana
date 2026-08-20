#!/usr/bin/env node
/**
 * Human walk of II.I create + search, as if posting before ship.
 *
 *   node scripts/manual-ii1-create-post-ui.mjs
 *
 * Starts nothing: set BASE_URL if next is already up.
 * Default BASE_URL=http://127.0.0.1:3011
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "http://127.0.0.1:3011").replace(/\/$/, "");
const OUT = path.resolve("scripts/out/ii1-create-human");
const FIX = path.resolve("scripts/tmp/ii1-qa");
const POST_ID = "qa-human-test";

let failures = 0;
const notes = [];

function ok(msg) {
  console.log(`OK    ${msg}`);
}
function fail(msg) {
  failures += 1;
  console.error(`FAIL  ${msg}`);
}
function info(msg) {
  console.log(`..    ${msg}`);
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function makePng(w, h, r, g, b) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < w; x++) {
      const i = row + 1 + x * 3;
      const stripe = x < w * 0.28;
      raw[i] = stripe ? 255 : r;
      raw[i + 1] = stripe ? 240 : g;
      raw[i + 2] = stripe ? 40 : b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function formField(buf, name) {
  const s = Buffer.isBuffer(buf) ? buf.toString("latin1") : String(buf ?? "");
  const re = new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`);
  const m = s.match(re);
  return m ? m[1] : null;
}

async function shot(page, name) {
  mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  info(`shot ${name}`);
  return file;
}

function dataUrlFromPng(buf) {
  return `data:image/png;base64,${buf.toString("base64")}`;
}

async function waitReady(page, timeout = 90_000) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < timeout) {
    try {
      const res = await page.goto(`${BASE}/dev/ii1-create-qa`, {
        waitUntil: "domcontentloaded",
        timeout: 15_000,
      });
      last = `${res?.status() ?? 0} ${page.url()}`;
      if (res && res.status() < 500) {
        const title = await page.locator(".ii1-create__title").textContent().catch(() => "");
        if (title && /New post/i.test(title)) return;
      }
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
    await page.waitForTimeout(1200);
  }
  throw new Error(`Create QA did not boot (${last})`);
}

async function pickFiles(page, files) {
  const input = page.locator("input.ii1-create__file");
  await input.setInputFiles(files);
  await page.waitForTimeout(500);
}

async function assertStage(page, { className, ratio, emptyForbidden = true }) {
  const stage = page.locator(".ii1-triptych").first();
  const count = await stage.count();
  if (count === 0) {
    fail(`missing collage stage (wanted ${className})`);
    return null;
  }
  const cls = (await stage.getAttribute("class")) || "";
  const ratioLabel = (await stage.getAttribute("data-ratio")) || "";
  const empty = await page.locator(".ii1-triptych__empty").count();
  if (!cls.includes(`ii1-triptych--${className}`)) {
    fail(`stage class ${cls} missing --${className}`);
  } else {
    ok(`stage ${className}`);
  }
  if (ratio && ratioLabel !== ratio) {
    fail(`card ratio ${ratioLabel || "(none)"} wanted ${ratio}`);
  } else if (ratio) {
    ok(`card stays ${ratio}`);
  }
  if (emptyForbidden && empty > 0) {
    fail(`empty collage cells still visible (${empty})`);
  }
  return stage;
}

async function clickFrame(page, label) {
  const btn = page.getByRole("button", { name: label, exact: true });
  if ((await btn.count()) === 0) {
    fail(`missing frame chip ${label}`);
    return;
  }
  await btn.click();
  await page.waitForTimeout(250);
}

async function panFirstMedia(page, selector) {
  const before = await page.evaluate((sel) => {
    const img = document.querySelector(sel);
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  }, selector);
  const el = page.locator(selector).first();
  const box = await el.boundingBox();
  if (!box) {
    fail(`cannot pan, missing ${selector}`);
    return;
  }
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.wheel(0, -360);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.18, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const after = await page.evaluate((sel) => {
    const img = document.querySelector(sel);
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  }, selector);
  if (!after || after === before) fail(`pan did not move crop (${before} -> ${after})`);
  else ok(`pan moved crop (${before} -> ${after})`);
  const [bx, by] = String(before || "50% 50%").split(/\s+/);
  const [ax, ay] = String(after || "").split(/\s+/);
  if (ax && ax !== bx && ay && ay !== by) ok("pan moved crop on x and y");
  else notes.push(`pan axes before=${before} after=${after}`);
}

async function assertLookChrome(page, look, lanes) {
  const scope = page.locator(".ii1-create, article.ii1-post, .ii1-post").first();
  const strips = await scope.locator(".ii1-process__x-stack--lane").count();
  const single = await scope.locator(".ii1-process__x-stack:not(.ii1-process__x-stack--lane)").count();
  const chips = await scope.locator(".ii1-process__y-chip").count();
  const tri = await scope.locator(".ii1-triptych").count();
  if (look === 1) {
    if (tri > 0) fail("look 1 still shows 3-up");
    else ok("look 1 hides the 3-up");
    if (strips > 0) fail(`look 1 should have 1 strip, got ${strips} lane strips`);
    else if (single === 0) fail("look 1 missing the single filmstrip");
    else ok("look 1 shows one filmstrip");
    if (lanes >= 2 && chips < lanes) fail(`look 1 missing lane circles (got ${chips})`);
    else if (lanes >= 2) ok("look 1 shows lane circles");
  } else {
    if (tri === 0) fail("look 3 did not restore 3-up");
    else ok("look 3 restores the 3-up");
    if (strips !== lanes) fail(`look 3 should show ${lanes} filmstrips, got ${strips}`);
    else ok(`look 3 shows ${lanes} filmstrips`);
    if (chips > 0) fail("look 3 should hide lane circles");
    const size = await scope.evaluate((root) => {
      const box = root.querySelector(".ii1-process__strips");
      const cell = root.querySelector(".ii1-process__x-stack--lane .ii1-process__x-cell");
      if (!box || !cell) return null;
      const b = box.getBoundingClientRect();
      const c = cell.getBoundingClientRect();
      return { bh: b.height, bw: b.width, ch: c.height, cw: c.width };
    });
    if (!size) fail("look 3 filmstrip box or cell missing");
    else if (size.bh < 48 || size.bw < 48 || size.ch < 24 || size.cw < 24) {
      fail(
        `look 3 filmstrips collapsed (box ${size.bw.toFixed(0)}x${size.bh.toFixed(0)}, cell ${size.cw.toFixed(0)}x${size.ch.toFixed(0)})`,
      );
    } else {
      ok("look 3 filmstrips have visible size");
    }
  }
}

async function assertCardFilled(page, label) {
  const r = await page.evaluate(() => {
    const card = document.querySelector(".ii1-create__stage-card");
    const trip = document.querySelector(".ii1-create__stage-card .ii1-triptych");
    if (!card || !trip) return null;
    const c = card.getBoundingClientRect();
    const t = trip.getBoundingClientRect();
    return { cw: c.width, ch: c.height, tw: t.width, th: t.height };
  });
  if (!r) fail(`${label}: missing 3-up card`);
  else if (r.th / r.ch < 0.9 || r.tw / r.cw < 0.9) {
    fail(`${label}: 3-up does not fill card (${r.tw.toFixed(0)}x${r.th.toFixed(0)} in ${r.cw.toFixed(0)}x${r.ch.toFixed(0)})`);
  } else {
    ok(`${label}: 3-up fills the card`);
  }
}

async function assertShareSheet(page) {
  const shareBtn = page.getByRole("button", { name: "Share" }).first();
  if ((await shareBtn.count()) === 0) {
    fail("Share button missing");
    return;
  }
  await shareBtn.click();
  await page.waitForSelector('[aria-label="Share post"]', { timeout: 6_000 });
  const text = await page.locator(".ii1-share").innerText();
  const needed = ["Copy link", "WhatsApp", "Messages", "Facebook", "TikTok", "Instagram", "Stories"];
  const missing = needed.filter((label) => !text.includes(label));
  if (missing.length) fail(`share missing ${missing.join(", ")}`);
  else ok("share lists outbound channels");
  if (!/Share one post/i.test(text)) fail("share missing one-process copy");
  else ok("share is one process, not one moment per app");
  if (/\bCollage\b/.test(text)) fail("share still says Collage");
  await page.locator(".ii1-share__close").click();
  await page.waitForTimeout(200);
}

function mockPostedMoment(mediaUrl, collage, aspect, focal) {
  return {
    id: POST_ID,
    kind: "media",
    visibility: "public",
    caption: "Human QA post",
    createdAt: new Date().toISOString(),
    mediaUrl,
    mediaKind: "photo",
    aspect,
    feedLayout: "triptych",
    collage,
    processStamps: [
      {
        id: "s0",
        label: "STEP",
        sortOrder: 0,
        faceMediaUrl: mediaUrl,
        faceMediaKind: "photo",
        options: [
          {
            id: "o0",
            label: "A",
            mediaUrl,
            mediaKind: "photo",
            sortOrder: 0,
            focal,
          },
          {
            id: "o1",
            label: "B",
            mediaUrl,
            mediaKind: "photo",
            sortOrder: 1,
          },
          {
            id: "o2",
            label: "C",
            mediaUrl,
            mediaKind: "photo",
            sortOrder: 2,
          },
        ],
      },
    ],
    author: { handle: "qa-human", displayName: "QA Human" },
  };
}

async function main() {
  mkdirSync(FIX, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const photos = {
    a: path.join(FIX, "face-a.png"),
    b: path.join(FIX, "face-b.png"),
    c: path.join(FIX, "face-c.png"),
  };
  writeFileSync(photos.a, makePng(720, 900, 28, 72, 160));
  writeFileSync(photos.b, makePng(720, 900, 16, 128, 72));
  writeFileSync(photos.c, makePng(720, 900, 176, 48, 48));
  const coverData = dataUrlFromPng(makePng(80, 100, 28, 72, 160));

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  page.setDefaultTimeout(20_000);

  let postedBody = null;
  await page.route("**/api/moments/media/presign", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "qa-file-fallback" }),
    });
  });
  await page.route("**/api/moments", async (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      postedBody = req.postDataBuffer();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ moment: { id: POST_ID } }),
      });
      return;
    }
    const collage = postedBody ? formField(postedBody, "collage") : "cap";
    const aspect = postedBody ? formField(postedBody, "aspect") : "portrait";
    const focal = postedBody ? formField(postedBody, "process_cell_focal_0_0") : "20.0 50.0 1.80";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        moments: [mockPostedMoment(coverData, collage || "cap", aspect || "portrait", focal || undefined)],
      }),
    });
  });
  await page.route("**/api/explore/feed**", async (route) => {
    const collage = postedBody ? formField(postedBody, "collage") : "cap";
    const aspect = postedBody ? formField(postedBody, "aspect") : "portrait";
    const focal = postedBody ? formField(postedBody, "process_cell_focal_0_0") : null;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [mockPostedMoment(coverData, collage || "cap", aspect || "portrait", focal || undefined)],
      }),
    });
  });

  console.log(`\nBASE ${BASE}`);
  await waitReady(page);
  await page.evaluate(() => {
    document.documentElement.dataset.esiTheme = "dark";
    document.documentElement.style.colorScheme = "dark";
  });
  await shot(page, "01-create-empty");

  const createText = await page.locator("body").innerText();
  if (/Sign in to publish/i.test(createText)) {
    fail("QA create page asked for sign-in");
  } else {
    ok("compose opened without sign-in wall");
  }

  await pickFiles(page, [photos.a]);
  if ((await page.locator(".ii1-create__focal-media, .ii1-create__focal img, .ii1-create__stage-card img").count()) === 0) {
    fail("first library photo did not land in the stage");
  } else {
    ok("first photo on the card");
  }
  await shot(page, "02-one-face");
  await panFirstMedia(page, ".ii1-create__focal img, .ii1-create__focal-media");
  const look1Pos = await page.evaluate(() => {
    const img = document.querySelector(".ii1-create__focal img, .ii1-create__focal-media");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  await shot(page, "02b-one-panned");

  await page.getByRole("button", { name: "Add next lane" }).click();
  await page.waitForTimeout(200);
  await pickFiles(page, [photos.b]);
  await page.waitForSelector(".ii1-create__frames", { timeout: 8_000 });
  ok("2-up frame picker appeared");
  await assertStage(page, { className: "two-split", ratio: "4:5" });
  await shot(page, "03-two-horizontal");

  await clickFrame(page, "Vertical");
  await assertStage(page, { className: "two-stack", ratio: "4:5" });
  await shot(page, "04-two-vertical");

  await clickFrame(page, "Horizontal");
  await assertStage(page, { className: "two-split", ratio: "4:5" });
  const look3 = page.getByRole("button", { name: "Show 1" });
  if ((await look3.count()) === 0) fail("look 3 toggle missing on 2-up");
  else {
    await look3.click();
    await page.waitForTimeout(200);
    await assertLookChrome(page, 1, 2);
    await page.getByRole("button", { name: "Show 3" }).click();
    await page.waitForTimeout(200);
    await assertLookChrome(page, 3, 2);
  }
  const look3Start = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych img");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (look1Pos && look3Start && look3Start === look1Pos) {
    fail(`look 3 inherited look 1 crop (${look3Start})`);
  } else {
    ok("look 3 crop starts independent of look 1");
  }
  await page.locator(".ii1-triptych__pane").first().click();
  await page.waitForTimeout(150);

  if ((await page.getByRole("slider", { name: "Zoom this slot" }).count()) > 0) {
    fail("zoom slider should be gone; drag and pinch only");
  } else {
    ok("no live zoom meter");
  }
  const createCopy = await page.locator("body").innerText();
  if (/\bCollage\b/.test(createCopy)) fail("create UI still says Collage");
  else ok("create says 3, not Collage");

  const pane = page.locator(".ii1-triptych__pane").first();
  const box = await pane.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.wheel(0, -480);
    await page.waitForTimeout(150);
  }
  const scaled = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych__pane.is-active img, .ii1-triptych img");
    if (!img) return "";
    return img.style.transform || getComputedStyle(img).transform;
  });
  if (/matrix|scale/i.test(scaled)) ok("wheel pinch-zoom scaled the slot");
  else notes.push(`wheel zoom transform=${scaled || "empty"} (pan still required)`);

  const beforePos = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych__pane.is-active img, .ii1-triptych img");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.55, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  }
  const afterPos = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych__pane.is-active img, .ii1-triptych img");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (!afterPos || afterPos === beforePos) {
    fail(`owner pan did not move crop (${beforePos} -> ${afterPos})`);
  } else {
    ok(`owner pan moved crop (${beforePos} -> ${afterPos})`);
  }
  const look3Pos = afterPos;
  await page.getByRole("button", { name: "Show 1" }).click();
  await page.waitForTimeout(200);
  const look1After3 = await page.evaluate(() => {
    const img = document.querySelector(".ii1-create__focal img, .ii1-create__focal-media");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (look1Pos && look1After3 && look1After3 === look1Pos) ok("look 1 crop stayed after look 3 pan");
  else fail(`look 1 crop changed after look 3 pan (${look1Pos} -> ${look1After3})`);
  await page.getByRole("button", { name: "Show 3" }).click();
  await page.waitForTimeout(200);
  const look3Back = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych img");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (look3Pos && look3Back && look3Back === look3Pos) ok("look 3 crop stayed after look 1");
  else fail(`look 3 crop changed after look 1 (${look3Pos} -> ${look3Back})`);
  const pane2 = page.locator(".ii1-triptych__pane").nth(1);
  const box2 = await pane2.boundingBox();
  const pane1Before = look3Back;
  if (box2) {
    await page.mouse.move(box2.x + box2.width * 0.5, box2.y + box2.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box2.x + box2.width * 0.8, box2.y + box2.height * 0.2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  }
  const pane1After = await page.evaluate(() => {
    const img = document.querySelector(".ii1-triptych__pane img");
    return img ? img.style.objectPosition || getComputedStyle(img).objectPosition : "";
  });
  if (pane1Before && pane1After === pane1Before) ok("look 3 faces keep independent crops");
  else notes.push(`lane 2 pan may have moved lane 1 (${pane1Before} -> ${pane1After})`);
  await shot(page, "05-two-cropped");

  await page.getByRole("button", { name: "Add next lane" }).click();
  await page.waitForTimeout(200);
  await pickFiles(page, [photos.c]);
  await page.waitForTimeout(400);

  await assertLookChrome(page, 3, 3);

  const threeLabels = ["Horizontal", "Vertical", "Board", "Board right", "One over two", "Two over one"];
  for (const label of threeLabels) {
    if ((await page.getByRole("button", { name: label, exact: true }).count()) === 0) {
      fail(`3-up missing frame ${label}`);
    }
  }
  ok("named 3-up frames are on the composer");

  const threeMap = [
    ["Horizontal", "three-split"],
    ["Vertical", "three-stack"],
    ["Board", "three-hero"],
    ["Board right", "three-hero-end"],
    ["One over two", "three-cap"],
    ["Two over one", "three-base"],
  ];
  for (const [label, cls] of threeMap) {
    await clickFrame(page, label);
    await assertStage(page, { className: cls, ratio: "4:5" });
    await shot(page, `06-three-${cls}`);
  }

  await page.getByRole("radio", { name: "16:9" }).click();
  await page.waitForTimeout(250);
  await assertStage(page, { className: "three-base", ratio: "16:9" });
  await assertCardFilled(page, "16:9");
  await shot(page, "07-landscape-16-9");

  await page.getByRole("radio", { name: "1:1" }).click();
  await page.waitForTimeout(250);
  await assertStage(page, { className: "three-base", ratio: "1:1" });
  await assertCardFilled(page, "1:1");
  await shot(page, "07b-square");

  await page.getByRole("radio", { name: "9:16" }).click();
  await page.waitForTimeout(250);
  await assertStage(page, { className: "three-base", ratio: "9:16" });
  await assertCardFilled(page, "9:16");
  await shot(page, "07c-story");

  await page.getByRole("radio", { name: "4:5" }).click();
  await page.waitForTimeout(250);
  await assertStage(page, { className: "three-base", ratio: "4:5" });
  await assertCardFilled(page, "4:5");

  await page.evaluate(() => {
    document.documentElement.dataset.esiTheme = "light";
    document.documentElement.style.colorScheme = "light";
  });
  await shot(page, "08-light-composer");
  await page.evaluate(() => {
    document.documentElement.dataset.esiTheme = "dark";
    document.documentElement.style.colorScheme = "dark";
  });

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForSelector("text=Caption", { timeout: 8_000 });
  ok("Next opened caption");
  const captionFrames = page.locator(".ii1-create__frames");
  if ((await captionFrames.count()) > 0 && (await captionFrames.isVisible())) {
    fail("caption still shows frame picker (crop is locked on this step)");
  } else {
    ok("caption hides the frame picker");
  }
  const captionZoom = page.getByRole("slider", { name: "Zoom this slot" });
  if ((await captionZoom.count()) > 0 && (await captionZoom.isVisible().catch(() => false))) {
    fail("caption step still offers owner zoom (viewers must not get this)");
  } else {
    ok("caption step does not offer crop controls");
  }
  await page.locator('textarea[placeholder="Write a caption."]').fill("Human QA post");
  await assertLookChrome(page, 3, 3);
  await shot(page, "09-caption");

  await page.getByRole("button", { name: "Post", exact: true }).click();
  await page.waitForTimeout(800);
  if (!postedBody) {
    fail("Post did not send /api/moments");
  } else {
    const collage = formField(postedBody, "collage");
    const aspect = formField(postedBody, "aspect");
    const feedLayout = formField(postedBody, "feedLayout");
    const focal = formField(postedBody, "process_cell_focal_0_0");
    if (collage !== "base") fail(`posted collage=${collage} wanted base`);
    else ok("posted collage=base");
    if (aspect !== "portrait") fail(`posted aspect=${aspect} wanted portrait`);
    else ok("posted aspect=portrait");
    if (feedLayout && feedLayout !== "triptych") fail(`posted feedLayout=${feedLayout}`);
    else ok("posted feedLayout=triptych");
    if (!focal) fail("posted body missing owner focal");
    else {
      const parts = String(focal).trim().split(/\s+/);
      const x = Number(parts[0]);
      const mx = Number(parts[3]);
      if (!Number.isFinite(x) || Math.abs(x - 50) < 0.2) fail(`posted look 1 focal did not keep pan (${focal})`);
      else if (parts.length < 6 || !Number.isFinite(mx)) fail(`posted focal missing look 3 crop (${focal})`);
      else ok(`posted owner focals 1 and 3 ${focal}`);
    }
  }

  await page.waitForURL(/\/explore\?posted=/, { timeout: 12_000 }).catch(() => null);
  const landed = page.url();
  if (!/posted=qa-human-test/.test(landed)) {
    fail(`after Post url was ${landed}`);
  } else {
    ok("after Post landed on feed with posted id");
  }
  const loading = page.getByText(/Loading your post/i);
  if ((await loading.count()) > 0) ok("feed showed loading your post");
  else notes.push("did not catch Loading your post (may have resolved instantly)");
  await page.waitForTimeout(1200);
  await shot(page, "10-feed-after-post");
  const feedImgs = page.locator(".ii1-post img, .ii1-triptych img");
  if ((await feedImgs.count()) === 0) fail("feed card has no images after post");
  else ok("feed card shows images");
  const emptyFeed = await page.locator(".ii1-triptych__empty").count();
  if (emptyFeed > 0) fail("feed still shows empty T panes");
  else ok("feed hides empty cells");
  if ((await page.getByRole("button", { name: "Show 1" }).count()) === 0) {
    notes.push("feed look 3 toggle not visible (may be look 1 default)");
  } else {
    ok("feed shows look 3");
    await assertLookChrome(page, 3, 3);
    await page.getByRole("button", { name: "Show 1" }).click();
    await page.waitForTimeout(200);
    await assertLookChrome(page, 1, 3);
    await page.getByRole("button", { name: "Show 3" }).click();
    await page.waitForTimeout(200);
    await assertLookChrome(page, 3, 3);
  }
  await assertShareSheet(page);
  await shot(page, "10b-feed-share");

  const exploreText = await page.locator("body").innerText();
  if (/\bFor you\b/i.test(exploreText) && /Following/i.test(exploreText)) {
    fail("Explore still shows For you / Following");
  } else {
    ok("Explore top does not show For you / Following");
  }

  await page.goto(`${BASE}/explore/create`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const wall = await page.locator("body").innerText();
  if (/Sign in/i.test(wall)) ok("real /explore/create still requires sign-in");
  else fail("real create skipped the sign-in wall");
  await shot(page, "11-create-signin");

  await page.goto(`${BASE}/dev/ii1-search-qa`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  await shot(page, "12-search-grid");
  const pin = page.locator("button.ii1-pin__media").first();
  if ((await pin.count()) === 0) {
    fail("search QA has no work pin");
  } else {
    await pin.click();
    await page.waitForSelector('[aria-label="Post viewer"]', { timeout: 8_000 });
    if (/\/u\//.test(page.url())) fail(`work tap navigated to ${page.url()}`);
    else ok("search work tap opened fullscreen process viewer");
    const viewerImgs = page.locator('[aria-label="Post viewer"] img');
    if ((await viewerImgs.count()) === 0) fail("process viewer has no images");
    else ok("process viewer shows images");
    const fill = await page.evaluate(() => {
      const viewer = document.querySelector('[aria-label="Post viewer"]');
      const stage =
        viewer?.querySelector(".ii1-immersive__stage--triptych") ||
        viewer?.querySelector(".ii1-triptych");
      if (!viewer || !stage) return null;
      const v = viewer.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      return {
        ratio: s.height / Math.max(1, v.height),
        sh: s.height,
        sw: s.width,
        top: s.top - v.top,
      };
    });
    if (!fill || fill.sh < 120 || fill.ratio < 0.28) {
      fail(
        `3-up left a black pit in the viewer (h=${fill ? fill.sh.toFixed(0) : 0} ratio=${
          fill ? fill.ratio.toFixed(2) : "none"
        })`,
      );
    } else {
      ok(`viewer 3-up fills the frame (${fill.sh.toFixed(0)}px, ${fill.ratio.toFixed(2)} of viewer)`);
    }
    await shot(page, "13-search-viewer");
    await assertShareSheet(page);
    await shot(page, "13b-viewer-share");
    await page.getByRole("button", { name: "Close" }).click().catch(async () => {
      await page.keyboard.press("Escape");
    });
  }

  await page.locator('input[aria-label="Search people and work"]').fill("qa-human");
  await page.waitForTimeout(500);
  const person = page.locator("a.ii1-search__person--row").first();
  if ((await person.count()) === 0) {
    fail("people row missing after search");
  } else {
    const href = await person.getAttribute("href");
    if (href !== "/u/qa-human") fail(`people row href=${href}`);
    else ok("people row still goes to profile");
  }
  await shot(page, "14-search-people");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/dev/ii1-create-qa`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  await pickFiles(page, [photos.a]);
  await page.getByRole("button", { name: "Add next lane" }).click();
  await pickFiles(page, [photos.b]);
  await page.waitForSelector(".ii1-create__frames", { timeout: 8_000 });
  await clickFrame(page, "Vertical");
  await assertStage(page, { className: "two-stack", ratio: "4:5" });
  await assertLookChrome(page, 3, 2);
  await page.getByRole("button", { name: "Show 1" }).click();
  await page.waitForTimeout(200);
  await assertLookChrome(page, 1, 2);
  await page.getByRole("button", { name: "Show 3" }).click();
  await page.waitForTimeout(200);
  await assertLookChrome(page, 3, 2);
  const nextBox = await page.getByRole("button", { name: "Next", exact: true }).boundingBox();
  if (!nextBox || nextBox.y >= 844 || nextBox.y + nextBox.height <= 0) {
    fail(`phone Next is off-screen (y=${nextBox ? nextBox.y.toFixed(0) : "missing"})`);
  } else {
    ok("phone Next stays on screen");
  }
  await page.getByRole("button", { name: "Add next lane" }).click();
  await pickFiles(page, [photos.c]);
  await page.waitForTimeout(300);
  await assertLookChrome(page, 3, 3);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForSelector("text=Caption", { timeout: 8_000 });
  const postBox = await page.getByRole("button", { name: "Post", exact: true }).boundingBox();
  if (!postBox || postBox.y >= 844 || postBox.y + postBox.height <= 0) {
    fail(`phone Post is off-screen (y=${postBox ? postBox.y.toFixed(0) : "missing"})`);
  } else {
    ok("phone Post stays on screen");
  }
  await shot(page, "15-phone-caption");

  await page.goto(`${BASE}/dev/ii1-search-qa`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const phonePin = page.locator("button.ii1-pin__media").first();
  if ((await phonePin.count()) === 0) {
    fail("phone search has no work pin");
  } else {
    await phonePin.click();
    await page.waitForSelector('[aria-label="Post viewer"]', { timeout: 8_000 });
    const phoneFill = await page.evaluate(() => {
      const viewer = document.querySelector('[aria-label="Post viewer"]');
      const stage =
        viewer?.querySelector(".ii1-immersive__stage--triptych") ||
        viewer?.querySelector(".ii1-triptych");
      if (!viewer || !stage) return null;
      const v = viewer.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      return { ratio: s.height / Math.max(1, v.height), sh: s.height };
    });
    if (!phoneFill || phoneFill.sh < 160 || phoneFill.ratio < 0.28) {
      fail(
        `phone viewer 3-up too small (h=${phoneFill ? phoneFill.sh.toFixed(0) : 0} ratio=${
          phoneFill ? phoneFill.ratio.toFixed(2) : "none"
        })`,
      );
    } else {
      ok(`phone viewer 3-up fills (${phoneFill.sh.toFixed(0)}px, ${phoneFill.ratio.toFixed(2)})`);
    }
    await assertShareSheet(page);
    await shot(page, "16-phone-viewer");
  }

  await browser.close();

  if (notes.length) {
    console.log("\nNotes:");
    for (const n of notes) console.log(`- ${n}`);
  }
  console.log(`\n${failures === 0 ? "PASS" : "FAIL"}  ${failures} failed  shots in ${OUT}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
