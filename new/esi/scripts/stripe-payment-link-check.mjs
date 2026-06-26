import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const text = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[m[1]] = val;
  }
  return env;
}

const env = loadEnv();
const key = env.STRIPE_SECRET_KEY;

async function api(path) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": "2025-02-24.acacia" },
  });
  return { status: res.status, body: await res.json() };
}

const links = await api("payment_links?limit=20&expand[]=data.line_items");
console.log("HTTP", links.status, "count:", links.body?.data?.length);
for (const pl of links.body?.data ?? []) {
  console.log("\n=== Payment Link ===");
  console.log("id:", pl.id);
  console.log("url:", pl.url);
  console.log("active:", pl.active);
  console.log("automatic_tax:", JSON.stringify(pl.automatic_tax));
  console.log("after_completion:", JSON.stringify(pl.after_completion));
  for (const li of pl.line_items?.data ?? []) {
    console.log("  line_item:", li.quantity, "x", li.price?.id, li.price?.unit_amount, li.price?.currency, "/", li.price?.recurring?.interval ?? "one-time");
  }
}
