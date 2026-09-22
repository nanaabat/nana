/**
 * Put Rhino "Work Sep …" vaults onto the Time Machine account (the one that owns LAD).
 *
 * A device-lease user can differ from the tryesi browser user. The vault then 404s
 * on /projects/:id and never appears as a chip. This moves only:
 *   - project 44726b9d-fe60-4dd8-ba76-db99ad63e388
 *   - project 94ec365d-0a68-40c6-988b-b6981f78df77 (Work Sep 22 1548)
 *   - other projects titled "Work Sep…"
 * and only when their owner has fewer vaults than the LAD owner.
 *
 * SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/claim-rhino-work-vault.mjs
 */

import { createClient } from "@supabase/supabase-js";

const KNOWN_PROJECT_IDS = [
  "44726b9d-fe60-4dd8-ba76-db99ad63e388",
  "94ec365d-0a68-40c6-988b-b6981f78df77",
];

const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(
  /\/$/,
  "",
);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!url || !serviceKey) {
  console.error("Need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function shortId(id) {
  const s = String(id || "");
  return s.length > 8 ? `${s.slice(0, 8)}…` : s;
}

const counts = new Map();
async function projectCount(ownerId) {
  if (counts.has(ownerId)) return counts.get(ownerId);
  const { count, error } = await sb
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", ownerId);
  if (error) throw new Error(`count projects: ${error.message}`);
  const n = count ?? 0;
  counts.set(ownerId, n);
  return n;
}

async function loadRows(filter) {
  let q = sb.from("projects").select("id, title, slug, owner_id, created_at");
  q = filter(q);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

const knownRows = [];
for (const id of KNOWN_PROJECT_IDS) {
  const rows = await loadRows((q) => q.eq("id", id));
  knownRows.push(...rows);
  console.log(`known ${id}: ${rows.length ? rows[0].title : "missing"}`);
}
const workRows = await loadRows((q) => q.ilike("title", "Work Sep%"));
const ladRows = await loadRows((q) => q.eq("title", "LAD"));

console.log(`Work Sep rows: ${workRows.length}`);
console.log(`LAD rows: ${ladRows.length}`);

if (ladRows.length === 0) {
  console.error("No project titled LAD. Refusing to guess the Time Machine account.");
  process.exit(1);
}

let destOwner = null;
let destCount = -1;
for (const row of ladRows) {
  const n = await projectCount(row.owner_id);
  console.log(`LAD owner ${shortId(row.owner_id)} vaults=${n}`);
  if (n > destCount) {
    destOwner = row.owner_id;
    destCount = n;
  }
}

const byId = new Map();
for (const row of [...knownRows, ...workRows]) byId.set(row.id, row);

let moved = 0;
for (const row of byId.values()) {
  const title = String(row.title || "");
  const n = await projectCount(row.owner_id);
  const forceKnown = KNOWN_PROJECT_IDS.includes(row.id);
  if (row.owner_id === destOwner) {
    console.log(`keep ${shortId(row.id)} "${title}" already on LAD account`);
    continue;
  }
  if (!forceKnown && !(n < destCount)) {
    console.log(
      `skip ${shortId(row.id)} "${title}" owner ${shortId(row.owner_id)} vaults=${n} (not a smaller account than LAD)`,
    );
    continue;
  }
  if (forceKnown) {
    console.log(
      `force ${shortId(row.id)} "${title}" owner ${shortId(row.owner_id)} vaults=${n} (known project id)`,
    );
  }

  const now = new Date().toISOString();
  let { error } = await sb
    .from("projects")
    .update({ owner_id: destOwner, updated_at: now })
    .eq("id", row.id)
    .eq("owner_id", row.owner_id);
  if (error && /unique|duplicate|23505/i.test(error.message)) {
    const slug = `${String(row.slug || "vault").slice(0, 60)}-rhino`;
    ({ error } = await sb
      .from("projects")
      .update({ owner_id: destOwner, slug, updated_at: now })
      .eq("id", row.id)
      .eq("owner_id", row.owner_id));
  }
  if (error) throw new Error(`move project ${row.id}: ${error.message}`);

  const { error: linkErr } = await sb
    .from("ooo_vault_links")
    .update({ owner_id: destOwner, updated_at: now })
    .eq("esi_project_id", row.id)
    .eq("owner_id", row.owner_id);
  if (linkErr) throw new Error(`move link ${row.id}: ${linkErr.message}`);

  const { error: eventErr } = await sb
    .from("ooo_events")
    .update({ actor_user_id: destOwner })
    .eq("project_id", row.id)
    .eq("actor_user_id", row.owner_id);
  if (eventErr) {
    console.log(`events not rewritten for ${shortId(row.id)}: ${eventErr.message}`);
  }

  console.log(
    `moved ${shortId(row.id)} "${title}" from ${shortId(row.owner_id)} (${n} vaults) onto LAD account`,
  );
  moved += 1;
}

console.log(`done moved=${moved}`);
