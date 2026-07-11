#!/usr/bin/env node
/** List esi-main Vercel env KEY NAMES only (no values). */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const meta = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "vercel-esi-main.project.json"), "utf8"),
);

function loadToken() {
  const cands = [
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "com.vercel.cli", "Data", "auth.json")
      : null,
    path.join(os.homedir(), ".local", "share", "com.vercel.cli", "auth.json"),
  ].filter(Boolean);
  for (const f of cands) {
    try {
      const j = JSON.parse(fs.readFileSync(f, "utf8"));
      if (j.token?.trim()) return j.token.trim();
    } catch {
      /* next */
    }
  }
  return process.env.VERCEL_TOKEN?.trim() || "";
}

const TOKEN = loadToken();
if (!TOKEN) {
  console.error("NO_TOKEN");
  process.exit(1);
}

const url = `https://api.vercel.com/v9/projects/${meta.projectId}/env?teamId=${meta.orgId}`;
const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
if (!res.ok) {
  console.error("LIST_FAIL", res.status, await res.text());
  process.exit(1);
}
const keys = ((await res.json()).envs ?? []).map((e) => e.key).sort();
console.log("COUNT", keys.length);
for (const k of keys) console.log(k);
console.log("HAS_RESEND", keys.includes("ESI_RESEND_API_KEY"));
console.log("HAS_FROM", keys.includes("ESI_EMAIL_FROM"));
