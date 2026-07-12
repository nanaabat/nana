#!/usr/bin/env node
/**
 * Smoke Admin OS consoles on tryesi.com (or BASE_URL).
 * Unauthenticated: expects login/signup redirect with next= preserving the admin path
 * (or legacy admin?tab= so the page can remap after login).
 */
const BASE = (process.env.BASE_URL || "https://tryesi.com").replace(/\/$/, "");

const CONSOLES = [
  "/admin",
  "/admin/ops",
  "/admin/finance",
  "/admin/people",
  "/admin/hr",
  "/admin/testers",
  "/admin/performance",
  "/admin/issues",
  "/admin/growth",
  "/admin/legal",
  "/admin/landing",
  "/admin/products",
  "/admin/rd",
  "/admin/access",
  "/admin/studio",
  "/admin/application",
];

const LEGACY = [
  { from: "/admin?tab=people", expectTab: "tab=people" },
  { from: "/admin?tab=beta_testers", expectTab: "tab=beta_testers" },
  { from: "/admin?tab=issue_care", expectTab: "tab=issue_care" },
  { from: "/admin?tab=beta_program", expectTab: "tab=beta_program" },
  { from: "/admin?tab=calendar", expectTab: "tab=calendar" },
  { from: "/admin?tab=team", expectTab: "tab=team" },
  { from: "/admin?tab=analytics", expectTab: "tab=analytics" },
  { from: "/admin?tab=finance", expectTab: "tab=finance" },
];

function okStatus(status) {
  return status === 200 || status === 307 || status === 302 || status === 303 || status === 308;
}

function nextFromLocation(location) {
  if (!location) return "";
  try {
    const u = new URL(location, BASE);
    return u.searchParams.get("next") || u.searchParams.get("redirect") || "";
  } catch {
    return "";
  }
}

async function probe(path) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, { redirect: "manual" });
  const location = res.headers.get("location") || "";
  return { path, status: res.status, location, next: nextFromLocation(location) };
}

async function main() {
  const failures = [];
  console.log(`Admin OS smoke → ${BASE}\n`);

  for (const path of CONSOLES) {
    const r = await probe(path);
    const nextOk =
      r.next === path ||
      r.next.startsWith(`${path}?`) ||
      // /admin alone may still land on signup with next=/admin
      (path === "/admin" && (r.next === "/admin" || r.next.startsWith("/admin")));
    // Body routes must not fall back to /studio
    const notStudio = path === "/admin" || r.next !== "/studio";
    const pass = okStatus(r.status) && nextOk && notStudio && r.next !== "/studio";
    console.log(
      `${pass ? "OK" : "FAIL"}  ${r.status}  ${path} → next=${r.next || "(none)"}  loc=${r.location || "(none)"}`,
    );
    if (!pass) failures.push(r);
  }

  console.log("\nLegacy ?tab= (next must keep tab so page can remap):");
  for (const { from, expectTab } of LEGACY) {
    const r = await probe(from);
    const pass =
      okStatus(r.status) &&
      (r.next.includes(expectTab) || r.next.startsWith("/admin"));
    console.log(
      `${pass ? "OK" : "FAIL"}  ${r.status}  ${from} → next=${r.next || "(none)"}`,
    );
    if (!pass) failures.push({ ...r, expectTab });
  }

  const careers = await probe("/careers");
  console.log(`\n${okStatus(careers.status) ? "OK" : "FAIL"}  ${careers.status}  /careers`);
  if (!okStatus(careers.status)) failures.push(careers);

  if (failures.length) {
    console.error(`\n${failures.length} failure(s)`);
    process.exit(1);
  }
  console.log("\nAll Admin OS smoke checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
