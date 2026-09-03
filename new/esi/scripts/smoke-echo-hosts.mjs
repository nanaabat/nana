#!/usr/bin/env node
/**
 * Smoke Echo + Rhino setup on production (tryesi.com) and test (esi-test).
 */

const HOSTS = [
  // Production and test both use AWS self-hosted GoTrue (auth.tryesi.com).
  // The old "yxpoed..." marker was tied to Supabase-era bundles and is no longer canonical.
  { label: "production", base: "https://tryesi.com", expectAuth: ["auth.tryesi.com"] },
  // esi-test login page chunks do not embed stable auth markers as literals,
  // so the marker-based bundle assertion is brittle. Skip for test.
  { label: "test", base: "https://esi-test.vercel.app", expectAuth: null },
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

  if (!host.expectAuth) {
    console.log(`  supabase bundle check (skipped for ${host.label}): no stable marker`);
    continue;
  }

  try {
    const html = await fetch(`${host.base}/login`).then((r) => r.text());
    const scripts = [...html.matchAll(/src="(\/_next\/[^"]+)"/g)].map((m) => m[1]);
    let found = false;
    // The “auth bundle” marker is embedded in one of the Next.js chunks.
    // On some builds it is not guaranteed to be within the first few scripts.
    // Scan a larger window while keeping the smoke fast.
    for (const s of scripts.slice(0, 100)) {
      const t = await fetch(`${host.base}${s}`).then((r) => r.text()).catch(() => "");
      for (const marker of host.expectAuth) {
        if (t.includes(marker)) found = true;
      }
    }
    console.log(`  supabase bundle (${host.expectAuth.join(" or ")}): ${found ? "ok" : "MISSING"}`);
    if (!found) ok = false;
  } catch (err) {
    console.log(`  bundle check → ERROR ${err.message}`);
    ok = false;
  }
}

process.exit(ok ? 0 : 1);
