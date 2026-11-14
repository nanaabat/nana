/**
 * Check live esi_profiles for esi and doud. Create a missing row
 * through the same auth user + profile insert ensureProfileForUser uses.
 * Does not touch aba. Prints handles and existence only.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HANDLES = [
  { handle: "esi", name: "Esi" },
  { handle: "doud", name: "Doud" },
];

function loadVercelToken() {
  const candidates = [
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "com.vercel.cli", "Data", "auth.json")
      : null,
    path.join(os.homedir(), ".local", "share", "com.vercel.cli", "auth.json"),
    path.join(os.homedir(), "Library", "Application Support", "com.vercel.cli", "auth.json"),
  ].filter(Boolean);
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      if (json.token?.trim()) return json.token.trim();
    } catch {
      // next
    }
  }
  return process.env.VERCEL_TOKEN?.trim() || "";
}

function loadProject() {
  const file = path.join(__dirname, "..", "vercel-esi-main.project.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

async function decryptEnv(token, projectId, teamId, keyName) {
  const headers = { Authorization: `Bearer ${token}` };
  const listRes = await fetch(
    `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${teamId}`,
    { headers },
  );
  if (!listRes.ok) throw new Error(`env list HTTP ${listRes.status}`);
  const envs = (await listRes.json()).envs ?? [];
  const row = envs.find((entry) => entry.key === keyName && (entry.target ?? []).includes("production"));
  const picked = row ?? envs.find((entry) => entry.key === keyName);
  if (!picked?.id) throw new Error(`missing env ${keyName}`);
  const urls = [
    `https://api.vercel.com/v9/projects/${projectId}/env/${picked.id}?teamId=${teamId}&decrypt=true`,
    `https://api.vercel.com/v10/projects/${projectId}/env/${picked.id}?teamId=${teamId}&decrypt=true`,
  ];
  for (const url of urls) {
    const res = await fetch(url, { headers });
    if (!res.ok) continue;
    const body = await res.json();
    const value = body.value ?? body.decryptedValue ?? "";
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  throw new Error(`could not decrypt ${keyName}`);
}

async function findByHandle(admin, handle) {
  const { data, error } = await admin
    .from("esi_profiles")
    .select("handle,onboarding_complete,user_id")
    .ilike("handle", handle)
    .maybeSingle();
  if (error) throw new Error(`lookup ${handle} failed`);
  return data;
}

async function publishHandle(admin, userId, handle, name) {
  const { error } = await admin
    .from("esi_profiles")
    .update({
      handle,
      display_name: name,
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw new Error(`profile publish ${handle} failed`);
}

async function ensureHandle(admin, handle, name) {
  const existing = await findByHandle(admin, handle);
  if (existing) {
    if (!existing.onboarding_complete) {
      await publishHandle(admin, existing.user_id, handle, name);
    }
    return { handle, exists: true, onboarded: true, created: false };
  }

  const email = `${handle}@brand.tryesi.com`;
  let userId = null;
  const createdUser = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { username: handle, name },
  });
  if (createdUser.error) {
    if (!/already|registered|exists|duplicate/i.test(createdUser.error.message)) {
      throw new Error(`auth create ${handle} failed`);
    }
    const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const hit = listed.data?.users?.find((user) => user.email?.toLowerCase() === email);
    userId = hit?.id ?? null;
    if (!userId) throw new Error(`auth user missing for ${handle}`);
  } else {
    userId = createdUser.data.user?.id ?? null;
  }
  if (!userId) throw new Error(`no user id for ${handle}`);

  const again = await findByHandle(admin, handle);
  if (again) {
    return { handle, exists: true, onboarded: Boolean(again.onboarding_complete), created: false };
  }

  const { error: insertError } = await admin.from("esi_profiles").insert({
    user_id: userId,
    handle,
    display_name: name,
    bio: "",
    tagline: "",
    studio_note: "Behind the scenes: pair folders, link vaults, and build your Chronicle.",
    default_vault_visibility: "private",
    onboarding_complete: false,
  });
  if (insertError && !/duplicate|unique/i.test(insertError.message)) {
    throw new Error(`profile insert ${handle} failed`);
  }

  await publishHandle(admin, userId, handle, name);

  const row = await findByHandle(admin, handle);
  return {
    handle,
    exists: Boolean(row),
    onboarded: Boolean(row?.onboarding_complete),
    created: true,
  };
}

async function main() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || "";
  let key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!url || !key) {
    const token = loadVercelToken();
    if (!token) throw new Error("no database credentials");
    const project = loadProject();
    url = await decryptEnv(token, project.projectId, project.orgId, "NEXT_PUBLIC_SUPABASE_URL");
    key = await decryptEnv(token, project.projectId, project.orgId, "SUPABASE_SERVICE_ROLE_KEY");
  }
  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const before = [];
  for (const item of HANDLES) {
    const row = await findByHandle(admin, item.handle);
    before.push({
      handle: item.handle,
      exists: Boolean(row),
      onboarded: Boolean(row?.onboarding_complete),
    });
  }
  console.log(JSON.stringify({ before }));

  const after = [];
  for (const item of HANDLES) {
    after.push(await ensureHandle(admin, item.handle, item.name));
  }
  console.log(JSON.stringify({ after }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "failed");
  process.exit(1);
});
