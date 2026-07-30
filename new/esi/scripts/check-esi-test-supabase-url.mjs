#!/usr/bin/env node
const html = await fetch("https://esi-test.vercel.app/login").then((r) => r.text());
const scripts = [...html.matchAll(/src="(\/_next\/[^"]+)"/g)].map((m) => m[1]);
let yxpoed = false;
let etboiir = false;
let authTryesi = false;
for (const s of scripts) {
  const t = await fetch(`https://esi-test.vercel.app${s}`).then((r) => r.text()).catch(() => "");
  if (t.includes("yxpoedffiylcjpbhzumt")) yxpoed = true;
  if (t.includes("etboiirlkvsrlfgwwsaj")) etboiir = true;
  if (t.includes("auth.tryesi.com")) authTryesi = true;
}
console.log("esi-test bundle:");
console.log("  test supabase (yxpoed):", yxpoed);
console.log("  prod supabase (etboiir):", etboiir, etboiir ? "← WRONG" : "");
console.log("  auth.tryesi.com:", authTryesi, authTryesi ? "← WRONG on test" : "");
process.exit(yxpoed && !etboiir && !authTryesi ? 0 : 1);
