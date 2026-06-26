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
const priceId = env.STRIPE_PRICE_BETA_MONTHLY;
if (!key) {
  console.error("Missing STRIPE_SECRET_KEY");
  process.exit(1);
}

async function api(path) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": "2025-02-24.acacia" },
  });
  return { status: res.status, body: await res.json() };
}

console.log("Key mode:", key.startsWith("sk_live") ? "LIVE" : "TEST");

const tax = await api("tax/settings");
console.log("\n=== Tax settings (status) ===");
console.log("HTTP", tax.status);
if (tax.body?.status) {
  console.log("status:", tax.body.status);
  console.log("status_details:", JSON.stringify(tax.body.status_details));
  console.log("defaults:", JSON.stringify(tax.body.defaults));
  console.log("head_office:", JSON.stringify(tax.body.head_office));
} else {
  console.log(JSON.stringify(tax.body));
}

if (priceId) {
  const price = await api(`prices/${priceId}?expand[]=product`);
  console.log("\n=== Configured base price ===");
  console.log("HTTP", price.status);
  if (price.body?.id) {
    console.log("price:", price.body.id, price.body.unit_amount, price.body.currency, "/", price.body.recurring?.interval);
    console.log("tax_behavior:", price.body.tax_behavior);
    const prod = price.body.product;
    console.log("product:", typeof prod === "object" ? prod.id : prod, "tax_code:", typeof prod === "object" ? prod.tax_code : "(not expanded)");
  } else {
    console.log(JSON.stringify(price.body));
  }
}

const pmc = await api("payment_method_configurations");
console.log("\n=== Payment method configurations ===");
console.log("HTTP", pmc.status);
for (const c of pmc.body?.data ?? []) {
  console.log("-", c.id, c.name, "active:", c.active, "default:", c.is_default);
}
