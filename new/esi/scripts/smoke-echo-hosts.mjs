#!/usr/bin/env node
/**
 * Smoke Echo + Rhino setup on production (tryesi.com) and test (esi-test).
 */

const HOSTS = [
  { label: "production", base: "https://tryesi.com", expectAuth: "auth.tryesi.com" },
  { label: "test", base: "https://esi-test.vercel.app", expectAuth: "yxpoedffiylcjpbhzumt" },
];

const PATHS = ["/echo", "/api/rhino/setup/version"];

let ok = true;

for (const host of HOSTS) {
  console.log(`\n${host.label} (${host.base})`);
  for (const path of PATHS) {
    try {
      const res = await fetch(`${host.base}${path}`, { redirect: "follow" });
      console.log(`  ${path} → ${res.status}`);
      if (!res.ok) ok = false;
      if (path.endsWith("/version")) {
        const json = await res.json();
        console.log(`    Echo ${json.version}`);
      }
    } catch (err) {
      console.log(`  ${path} → ERROR ${err.message}`);
      ok = false;
    }
  }

  try {
    const html = await fetch(`${host.base}/login`).then((r) => r.text());
    const scripts = [...html.matchAll(/src="(\/_next\/[^"]+)"/g)].map((m) => m[1]);
    let found = false;
    for (const s of scripts.slice(0, 12)) {
      const t = await fetch(`${host.base}${s}`).then((r) => r.text()).catch(() => "");
      if (t.includes(host.expectAuth)) found = true;
    }
    console.log(`  supabase bundle (${host.expectAuth}): ${found ? "ok" : "MISSING"}`);
    if (!found) ok = false;
  } catch (err) {
    console.log(`  bundle check → ERROR ${err.message}`);
    ok = false;
  }
}

process.exit(ok ? 0 : 1);
