// Run: node --test ooo/connectors/ooo-for-adobe/illustrator-cep/tests
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const js = (name) => require(join(here, "..", "client", "js", name));

test("hey dood ptt chord parse and show-desktop migration", () => {
  const shared = require(join(here, "..", "..", "..", "shared", "hey-dood-ptt-chord.js"));
  const cep = js("hey-dood-ptt-chord.js");
  const sharedRun = shared.selfTest();
  const local = cep.selfTest();
  assert.deepEqual(sharedRun.errors, []);
  assert.deepEqual(local.errors, []);
  assert.equal(shared.DEFAULT_CHORD, "Ctrl+Shift+Space");
  assert.deepEqual(shared.DEFAULT_FALLBACKS, ["Ctrl+Alt+Space", "Ctrl+Shift+D"]);
  const space = shared.parseChord("Ctrl+Shift+Space");
  assert.equal(space.keys[0], "Space");
  assert.equal(space.mods.meta, false);
  assert.equal(shared.pickChord({ chord: "Win+D" }).label, "Ctrl+Shift+Space");
});

test("hey dood coach self test", () => {
  const coach = require(join(here, "..", "..", "..", "shared", "hey-dood-coach.js"));
  const cep = js("hey-dood-coach.js");
  const shared = coach.selfTest();
  const local = cep.selfTest();
  assert.deepEqual(shared.errors, []);
  assert.deepEqual(local.errors, []);
  assert.equal(cep.PROTECTED_VERSION, "1.8.52");
});

test("dood-diff self test", () => {
  const r = js("dood-diff.js").selfTest();
  assert.deepEqual(r.errors, []);
  assert.ok(r.ok);
});

test("dood-canvas-truth self test", () => {
  const r = js("dood-canvas-truth.js").selfTest();
  assert.deepEqual(r.errors, []);
  assert.ok(r.ok);
});

test("dood-vault-sheet: initialized sheet keeps its vault, otherwise pick or new", () => {
  const r = js("dood-vault-sheet.js").selfTest();
  assert.deepEqual(r.errors, []);
  assert.ok(r.ok);
});

test("doud-collab-branch: contributor reuses the same @handle line", () => {
  const r = js("dood-collab-branch.js").selfTest();
  assert.deepEqual(r.errors, []);
  assert.ok(r.ok);
});

test("dood-seals default names use date + time and never Land", () => {
  const seals = js("dood-seals.js");
  const name = seals.defaultSealName(new Date(2026, 8, 23, 19, 12));
  assert.match(name, /Sep 23, 2026/);
  assert.match(name, /7:12/);
  assert.equal(seals.sanitizeName("   "), null);
  assert.equal(seals.sanitizeName("x".repeat(100)).length, 80);
});

test("dood-http transport helpers", () => {
  const http = js("dood-http.js");
  assert.equal(http.parseJsonSafe("\uFEFF{\"a\":1}").a, 1);
  assert.equal(http.parseJsonSafe("nope"), null);
  assert.ok(http.isTransportError(new Error("Failed to fetch")));
  assert.ok(http.isTransportError(Object.assign(new Error("x"), { transport: true })));
  assert.ok(!http.isTransportError(new Error("HTTP 401: Unauthorized")));
  assert.ok(http.hasNode(), "node https available under node:test");
});

test("dood-labels: undo detection is symmetric only for exact reversals", () => {
  const d = js("dood-diff.js");
  const e = (key, cx) => ({
    key,
    label: key,
    kind: "PathItem",
    matrix: [1, 0, 0, cx, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    center: [cx, 0],
    size: [10, 10],
    pointCount: 4,
    formSig: "f",
    radialSig: "r",
    styleSig: "s",
    textSig: "",
    layer: "L",
  });
  const a = { k: e("k", 0) };
  const b = { k: e("k", 5) };
  const c = { k: e("k", 9) };
  const forward = d.diff(a, b);
  assert.ok(d.isReverseOf(d.diff(b, a), forward));
  assert.ok(!d.isReverseOf(d.diff(b, c), forward));
});
