#!/usr/bin/env node
/**
 * List Vercel projects visible to VERCEL_TOKEN and unlink Git for legacy names
 * that still post "Account is blocked" commit statuses on GitHub PRs.
 *
 * Targets (name match, case-insensitive):
 *   esi-main-legacy, esi-test-legacy, nana
 *
 * Never unlinks: esi-main, esi-test (exact) on team esi-57eb.
 *
 * Env: VERCEL_TOKEN (required), VERCEL_ORG_ID (optional team scope),
 *      DRY_RUN=true to list only.
 */

const TOKEN = process.env.VERCEL_TOKEN?.trim() || "";
const TEAM_ID = process.env.VERCEL_ORG_ID?.trim() || "";
const DRY = /^(1|true|yes)$/i.test(process.env.DRY_RUN || "");

const LEGACY_NAMES = new Set(["esi-main-legacy", "esi-test-legacy", "nana"]);
const PROTECTED_EXACT = new Set(["esi-main", "esi-test"]);

if (!TOKEN) {
  console.error("Missing VERCEL_TOKEN");
  process.exit(1);
}

async function vercel(path, { method = "GET", body, teamId } = {}) {
  const qs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
  const res = await fetch(`https://api.vercel.com${path}${qs}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json };
}

async function listAllProjects(teamId) {
  const out = [];
  let until = undefined;
  for (let i = 0; i < 20; i++) {
    const path = until
      ? `/v9/projects?limit=100&until=${until}`
      : `/v9/projects?limit=100`;
    // vercel() appends ?teamId — handle manually for extra query
    const qs = new URLSearchParams({ limit: "100" });
    if (until) qs.set("until", String(until));
    if (teamId) qs.set("teamId", teamId);
    const res = await fetch(`https://api.vercel.com/v9/projects?${qs}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(`list projects failed (${teamId || "personal"}): ${res.status} ${JSON.stringify(json)}`);
    }
    const batch = json.projects || [];
    out.push(...batch);
    if (!json.pagination?.next) break;
    until = json.pagination.next;
  }
  return out;
}

function isLegacy(p) {
  const name = String(p.name || "").toLowerCase();
  if (PROTECTED_EXACT.has(name)) return false;
  return LEGACY_NAMES.has(name);
}

async function unlinkGit(projectId, teamId) {
  // Nulling link / empty repo disconnects Git integration (stops PR statuses).
  return vercel(`/v9/projects/${projectId}`, {
    method: "PATCH",
    teamId,
    body: { gitRepository: null },
  });
}

async function main() {
  const scopes = [];
  if (TEAM_ID) scopes.push({ label: `team:${TEAM_ID}`, teamId: TEAM_ID });
  scopes.push({ label: "token-default", teamId: undefined });

  // Also list teams the token can see
  const teamsRes = await vercel("/v2/teams");
  console.log(`teams list HTTP ${teamsRes.status}`);
  if (teamsRes.ok && Array.isArray(teamsRes.json?.teams)) {
    for (const t of teamsRes.json.teams) {
      const id = t.id || t.teamId;
      if (id && id !== TEAM_ID) scopes.push({ label: `team:${t.slug || id}`, teamId: id });
    }
  } else {
    console.log("teams payload:", JSON.stringify(teamsRes.json)?.slice(0, 400));
  }

  const seen = new Set();
  const matches = [];

  for (const scope of scopes) {
    try {
      const projects = await listAllProjects(scope.teamId);
      console.log(`[${scope.label}] ${projects.length} projects`);
      for (const p of projects) {
        const key = `${scope.teamId || "default"}:${p.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const link = p.link || p.gitRepository || null;
        console.log(
          `  - ${p.name} (${p.id}) git=${link ? `${link.type || "git"}:${link.repo || link.repoOwner + "/" + link.repoName || "?"}` : "none"}`,
        );
        if (isLegacy(p)) matches.push({ project: p, teamId: scope.teamId, label: scope.label });
      }
    } catch (e) {
      console.warn(`[${scope.label}] ${e.message || e}`);
    }
  }

  console.log(`\nLegacy matches: ${matches.length}`);
  if (matches.length === 0) {
    console.log(
      "No legacy projects visible to this token. The blocked-account projects must be unlinked from the Vercel dashboard of the blocked account, or remove that Vercel GitHub App's access to nanaabat/nana.",
    );
    process.exit(0);
  }

  for (const { project: p, teamId, label } of matches) {
    console.log(`\n→ ${p.name} (${p.id}) scope=${label}`);
    if (DRY) {
      console.log("  dry-run: skip unlink");
      continue;
    }
    const res = await unlinkGit(p.id, teamId);
    console.log(`  unlink HTTP ${res.status}: ${JSON.stringify(res.json)?.slice(0, 300)}`);
    if (!res.ok) {
      // Fallback: disable deployments from Git
      const res2 = await vercel(`/v9/projects/${p.id}`, {
        method: "PATCH",
        teamId,
        body: {
          ssoProtection: undefined,
          gitForkProtection: false,
          commandForIgnoringBuildStep: "exit 0",
        },
      });
      console.log(`  ignore-build fallback HTTP ${res2.status}`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
