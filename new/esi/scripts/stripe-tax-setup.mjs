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

async function api(path, method = "GET", form) {
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Stripe-Version": "2025-02-24.acacia",
    },
  };
  if (form) {
    opts.headers["Content-Type"] = "application/x-www-form-urlencoded";
    opts.body = form;
  }
  const res = await fetch(`https://api.stripe.com/v1/${path}`, opts);
  return { status: res.status, body: await res.json() };
}

// 1) Find SaaS tax codes
const codes = await api("tax_codes?limit=100");
const saas = (codes.body?.data ?? []).filter((c) => /software as a service|SaaS/i.test(c.name));
console.log("=== Candidate SaaS tax codes ===");
for (const c of saas) console.log(c.id, "-", c.name);

const chosen = saas.find((c) => /business/i.test(c.name)) ?? saas[0];
if (!chosen) {
  console.error("No SaaS tax code found; listing first 10 codes:");
  for (const c of (codes.body?.data ?? []).slice(0, 10)) console.log(c.id, "-", c.name);
  process.exit(1);
}
console.log("\nChosen tax code:", chosen.id, "-", chosen.name);

// 2) Set product tax_code
const price = await api(`prices/${priceId}`);
const productId = price.body?.product;
console.log("\nProduct:", productId);
const upd = await api(`products/${productId}`, "POST", new URLSearchParams({ tax_code: chosen.id }).toString());
console.log("Update product ->", upd.status, "tax_code:", upd.body?.tax_code);

// 3) Test a tax calculation for MA 02138
const calcForm = new URLSearchParams();
calcForm.set("currency", "usd");
calcForm.set("line_items[0][amount]", "2091");
calcForm.set("line_items[0][reference]", "esi-pro");
calcForm.set("line_items[0][tax_behavior]", "exclusive");
calcForm.set("line_items[0][tax_code]", chosen.id);
calcForm.set("customer_details[address][country]", "US");
calcForm.set("customer_details[address][state]", "MA");
calcForm.set("customer_details[address][postal_code]", "02138");
calcForm.set("customer_details[address_source]", "billing");
const calc = await api("tax/calculations", "POST", calcForm.toString());
console.log("\n=== Test tax calculation (MA 02138, $20.91 base) ===");
console.log("HTTP", calc.status);
if (calc.body?.tax_amount_exclusive != null) {
  console.log("tax_amount_exclusive (cents):", calc.body.tax_amount_exclusive);
  console.log("amount_total (cents):", calc.body.amount_total);
  console.log("tax_breakdown:", JSON.stringify(calc.body.tax_breakdown?.map((b) => ({ rate: b.tax_rate_details?.percentage_decimal, amount: b.amount }))));
} else {
  console.log(JSON.stringify(calc.body));
}

// Write chosen code to a file for the app to read (optional reference)
console.log("\nDONE. Use tax code:", chosen.id);
