import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";
import { validateOutboundWebhookUrl } from "@/lib/security/outbound-webhook-url";

const SETTINGS_SELECT = [
  "project_id",
  "default_branch",
  "branch_protection_enabled",
  "release_immutability",
  "feature_wiki",
  "feature_issues",
  "feature_projects",
  "feature_pull_requests",
  "feature_discussions",
  "feature_sponsorships",
  "allow_merge_commit",
  "allow_squash_merge",
  "allow_rebase_merge",
  "always_suggest_update_pr_branches",
  "allow_auto_merge",
  "auto_delete_head_branches",
  "require_signoff_web_commits",
  "allow_commit_comments",
  "include_git_lfs_in_archives",
  "auto_close_issues_with_merged_pr",
  "archived",
  "rule_block_main_merges",
  "rule_require_linear_history",
  "actions_policy",
  "actions_require_pinned_sha",
  "actions_artifact_retention_days",
  "actions_allow_fork_pr_workflows",
  "actions_workflow_permissions",
  "actions_can_approve_pull_requests",
  "runners_enabled",
  "oidc_use_default_sub",
  "models_mode",
  "webhooks",
  "deployment_environments",
  "pages_enabled",
  "pages_note",
  "advanced_security",
  "deploy_keys",
  "repository_secrets",
  "github_apps",
  "email_notifications",
  "created_at",
  "updated_at",
].join(", ");

type AdvancedSecuritySettings = {
  dependency_graph: boolean;
  dependabot_alerts: boolean;
  dependabot_security_updates: boolean;
  dependabot_grouped_security: boolean;
  dependabot_version_updates: boolean;
  dependabot_self_hosted_runners: boolean;
  security_policy_enabled: boolean;
  security_policy_body: string;
  code_scanning_enabled: boolean;
};

function defaultAdvancedSecurity(): AdvancedSecuritySettings {
  return {
    dependency_graph: false,
    dependabot_alerts: false,
    dependabot_security_updates: false,
    dependabot_grouped_security: false,
    dependabot_version_updates: false,
    dependabot_self_hosted_runners: false,
    security_policy_enabled: false,
    security_policy_body: "",
    code_scanning_enabled: false,
  };
}

function normalizeAdvancedSecurity(v: unknown): AdvancedSecuritySettings {
  const d = defaultAdvancedSecurity();
  if (!v || typeof v !== "object") return d;
  const o = v as Record<string, unknown>;
  (Object.keys(d) as (keyof AdvancedSecuritySettings)[]).forEach((k) => {
    if (k === "security_policy_body") {
      if (typeof o[k] === "string") d[k] = o[k].slice(0, 20000);
      return;
    }
    if (typeof d[k] === "boolean" && typeof o[k] === "boolean") d[k] = o[k];
  });
  return d;
}

/** Merge partial advanced_security patch into stored value (GitHub-style toggles + policy text). */
function mergeAdvancedSecurityPatch(current: unknown, patch: unknown): AdvancedSecuritySettings {
  const base = normalizeAdvancedSecurity(current);
  if (!patch || typeof patch !== "object") return base;
  const p = patch as Record<string, unknown>;
  const out = { ...base };
  (Object.keys(base) as (keyof AdvancedSecuritySettings)[]).forEach((k) => {
    if (!Object.prototype.hasOwnProperty.call(p, k)) return;
    if (k === "security_policy_body") {
      if (typeof p[k] === "string") out[k] = p[k].slice(0, 20000);
      return;
    }
    if (typeof p[k] === "boolean") out[k] = p[k];
  });
  return out;
}

function normalizeRepoSecretList(arr: unknown): Array<{ name: string; updated_at?: string | null }> {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const r = x as Record<string, unknown>;
      const name = String(r.name || "").trim();
      if (!name) return null;
      return { name, updated_at: r.updated_at != null ? String(r.updated_at) : null };
    })
    .filter(Boolean) as Array<{ name: string; updated_at?: string | null }>;
}

function normalizeRepoSecrets(v: unknown): {
  actions: Array<{ name: string; updated_at?: string | null }>;
  codespaces: Array<{ name: string; updated_at?: string | null }>;
  dependabot: Array<{ name: string; updated_at?: string | null }>;
} {
  const empty = {
    actions: [] as Array<{ name: string; updated_at?: string | null }>,
    codespaces: [] as Array<{ name: string; updated_at?: string | null }>,
    dependabot: [] as Array<{ name: string; updated_at?: string | null }>,
  };
  if (!v || typeof v !== "object") return empty;
  const o = v as Record<string, unknown>;
  return {
    actions: normalizeRepoSecretList(o.actions),
    codespaces: normalizeRepoSecretList(o.codespaces),
    dependabot: normalizeRepoSecretList(o.dependabot),
  };
}

function mergeRepoSecrets(
  current: unknown,
  patch: unknown
): {
  actions: Array<{ name: string; updated_at?: string | null }>;
  codespaces: Array<{ name: string; updated_at?: string | null }>;
  dependabot: Array<{ name: string; updated_at?: string | null }>;
} {
  const c = normalizeRepoSecrets(current);
  if (!patch || typeof patch !== "object") return c;
  const p = patch as Record<string, unknown>;
  return {
    actions: Array.isArray(p.actions) ? normalizeRepoSecretList(p.actions) : c.actions,
    codespaces: Array.isArray(p.codespaces) ? normalizeRepoSecretList(p.codespaces) : c.codespaces,
    dependabot: Array.isArray(p.dependabot) ? normalizeRepoSecretList(p.dependabot) : c.dependabot,
  };
}

function normalizeWebhooks(v: unknown): Array<{ url: string; name?: string | null; active?: boolean }> {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = x as Record<string, unknown>;
      const rawUrl = String(o.url || "").trim();
      if (!rawUrl) return null;
      const checked = validateOutboundWebhookUrl(rawUrl);
      if (!checked.ok) return null;
      return {
        url: checked.url,
        name: o.name != null ? String(o.name).slice(0, 120) : null,
        active: o.active === false ? false : true,
      };
    })
    .filter(Boolean) as Array<{ url: string; name?: string | null; active?: boolean }>;
}

function normalizeStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x || "").trim()).filter(Boolean);
}

function normalizeDeployKeys(
  v: unknown
): Array<{ id: string; title: string; fingerprint?: string | null }> {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = x as Record<string, unknown>;
      const title = String(o.title || o.name || "").trim();
      if (!title) return null;
      const id = String(o.id || randomUUID());
      return {
        id,
        title,
        fingerprint: o.fingerprint != null ? String(o.fingerprint) : null,
      };
    })
    .filter(Boolean) as Array<{ id: string; title: string; fingerprint?: string | null }>;
}

function normalizeGithubApps(v: unknown): Array<{ name: string; developer?: string | null }> {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = x as Record<string, unknown>;
      const name = String(o.name || "").trim();
      if (!name) return null;
      return { name, developer: o.developer != null ? String(o.developer) : null };
    })
    .filter(Boolean) as Array<{ name: string; developer?: string | null }>;
}

function normalizeEmailNotifications(v: unknown): {
  addresses: string;
  approved_header: string;
  active: boolean;
} {
  const d = { addresses: "", approved_header: "", active: false };
  if (!v || typeof v !== "object") return d;
  const o = v as Record<string, unknown>;
  return {
    addresses: String(o.addresses || ""),
    approved_header: String(o.approved_header || ""),
    active: Boolean(o.active),
  };
}

function defaults(projectId: string) {
  return {
    project_id: projectId,
    default_branch: "main",
    branch_protection_enabled: false,
    release_immutability: false,
    feature_wiki: false,
    feature_issues: true,
    feature_projects: true,
    feature_pull_requests: true,
    feature_discussions: false,
    feature_sponsorships: false,
    allow_merge_commit: true,
    allow_squash_merge: true,
    allow_rebase_merge: true,
    always_suggest_update_pr_branches: false,
    allow_auto_merge: false,
    auto_delete_head_branches: false,
    require_signoff_web_commits: false,
    allow_commit_comments: true,
    include_git_lfs_in_archives: false,
    auto_close_issues_with_merged_pr: true,
    archived: false,
    rule_block_main_merges: false,
    rule_require_linear_history: false,
    actions_policy: "all",
    actions_require_pinned_sha: false,
    actions_artifact_retention_days: 90,
    actions_allow_fork_pr_workflows: false,
    actions_workflow_permissions: "read",
    actions_can_approve_pull_requests: false,
    runners_enabled: false,
    oidc_use_default_sub: true,
    models_mode: "disabled",
    webhooks: [],
    deployment_environments: [],
    pages_enabled: false,
    pages_note: null,
    advanced_security: defaultAdvancedSecurity(),
    deploy_keys: [],
    repository_secrets: { actions: [], codespaces: [], dependabot: [] },
    github_apps: [],
    email_notifications: { addresses: "", approved_header: "", active: false },
  };
}

function isMissingSettingsTable(message: string): boolean {
  return /project_settings|relation .* does not exist|schema cache|PGRST/i.test(message);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_settings")
    .select(SETTINGS_SELECT)
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) {
    const msg = String(error.message || "");
    if (!isMissingSettingsTable(msg)) return NextResponse.json({ error: msg }, { status: 500 });
    return NextResponse.json({ ok: true, role, settings: defaults(projectId), settings_source: "defaults_missing_table" });
  }
  return NextResponse.json({ ok: true, role, settings: data ?? defaults(projectId), settings_source: data ? "db" : "defaults" });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role !== "owner") return NextResponse.json({ error: "Only owners can edit vault settings." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const b = body.settings && typeof body.settings === "object" ? (body.settings as Record<string, unknown>) : body;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(b, k);

  const supabase = await createSupabaseServerClient();
  const { data: existingData, error: existingErr } = await supabase
    .from("project_settings")
    .select(SETTINGS_SELECT)
    .eq("project_id", projectId)
    .maybeSingle();
  if (existingErr) {
    const msg = String(existingErr.message || "");
    if (isMissingSettingsTable(msg)) {
      return NextResponse.json({ error: "project_settings table is not deployed yet. Apply latest migration." }, { status: 503 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  const current = ((existingData ?? defaults(projectId)) as Record<string, unknown>);

  const update = {
    project_id: projectId,
    default_branch: has("default_branch")
      ? (String(b.default_branch || "main").trim() || "main")
      : String(current.default_branch || "main"),
    branch_protection_enabled: has("branch_protection_enabled")
      ? Boolean(b.branch_protection_enabled)
      : Boolean(current.branch_protection_enabled),
    release_immutability: has("release_immutability")
      ? Boolean(b.release_immutability)
      : Boolean(current.release_immutability),
    feature_wiki: has("feature_wiki") ? Boolean(b.feature_wiki) : Boolean(current.feature_wiki),
    feature_issues: has("feature_issues") ? b.feature_issues !== false : current.feature_issues !== false,
    feature_projects: has("feature_projects") ? b.feature_projects !== false : current.feature_projects !== false,
    feature_pull_requests: has("feature_pull_requests") ? b.feature_pull_requests !== false : current.feature_pull_requests !== false,
    feature_discussions: has("feature_discussions") ? Boolean(b.feature_discussions) : Boolean(current.feature_discussions),
    feature_sponsorships: has("feature_sponsorships") ? Boolean(b.feature_sponsorships) : Boolean(current.feature_sponsorships),
    allow_merge_commit: has("allow_merge_commit") ? b.allow_merge_commit !== false : current.allow_merge_commit !== false,
    allow_squash_merge: has("allow_squash_merge") ? b.allow_squash_merge !== false : current.allow_squash_merge !== false,
    allow_rebase_merge: has("allow_rebase_merge") ? b.allow_rebase_merge !== false : current.allow_rebase_merge !== false,
    always_suggest_update_pr_branches: has("always_suggest_update_pr_branches")
      ? Boolean(b.always_suggest_update_pr_branches)
      : Boolean(current.always_suggest_update_pr_branches),
    allow_auto_merge: has("allow_auto_merge") ? Boolean(b.allow_auto_merge) : Boolean(current.allow_auto_merge),
    auto_delete_head_branches: has("auto_delete_head_branches")
      ? Boolean(b.auto_delete_head_branches)
      : Boolean(current.auto_delete_head_branches),
    require_signoff_web_commits: has("require_signoff_web_commits")
      ? Boolean(b.require_signoff_web_commits)
      : Boolean(current.require_signoff_web_commits),
    allow_commit_comments: has("allow_commit_comments") ? b.allow_commit_comments !== false : current.allow_commit_comments !== false,
    include_git_lfs_in_archives: has("include_git_lfs_in_archives")
      ? Boolean(b.include_git_lfs_in_archives)
      : Boolean(current.include_git_lfs_in_archives),
    auto_close_issues_with_merged_pr: has("auto_close_issues_with_merged_pr")
      ? b.auto_close_issues_with_merged_pr !== false
      : current.auto_close_issues_with_merged_pr !== false,
    archived: has("archived") ? Boolean(b.archived) : Boolean(current.archived),
    rule_block_main_merges: has("rule_block_main_merges")
      ? Boolean(b.rule_block_main_merges)
      : Boolean(current.rule_block_main_merges),
    rule_require_linear_history: has("rule_require_linear_history")
      ? Boolean(b.rule_require_linear_history)
      : Boolean(current.rule_require_linear_history),
    actions_policy: (() => {
      const raw = has("actions_policy") ? b.actions_policy : current.actions_policy;
      const v = String(raw || "all").trim().toLowerCase();
      return v === "disabled" || v === "selected" ? v : "all";
    })(),
    actions_require_pinned_sha: has("actions_require_pinned_sha")
      ? Boolean(b.actions_require_pinned_sha)
      : Boolean(current.actions_require_pinned_sha),
    actions_artifact_retention_days: Math.max(
      1,
      Math.min(400, Number((has("actions_artifact_retention_days") ? b.actions_artifact_retention_days : current.actions_artifact_retention_days) || 90))
    ),
    actions_allow_fork_pr_workflows: has("actions_allow_fork_pr_workflows")
      ? Boolean(b.actions_allow_fork_pr_workflows)
      : Boolean(current.actions_allow_fork_pr_workflows),
    actions_workflow_permissions: (() => {
      const raw = has("actions_workflow_permissions")
        ? b.actions_workflow_permissions
        : current.actions_workflow_permissions;
      return String(raw || "read").trim().toLowerCase() === "read_write" ? "read_write" : "read";
    })(),
    actions_can_approve_pull_requests: has("actions_can_approve_pull_requests")
      ? Boolean(b.actions_can_approve_pull_requests)
      : Boolean(current.actions_can_approve_pull_requests),
    runners_enabled: has("runners_enabled") ? Boolean(b.runners_enabled) : Boolean(current.runners_enabled),
    oidc_use_default_sub: has("oidc_use_default_sub") ? b.oidc_use_default_sub !== false : current.oidc_use_default_sub !== false,
    models_mode: has("models_mode")
      ? String(b.models_mode || "disabled").toLowerCase() === "enabled"
        ? "enabled"
        : "disabled"
      : String(current.models_mode || "disabled").toLowerCase() === "enabled"
        ? "enabled"
        : "disabled",
    webhooks: has("webhooks") ? normalizeWebhooks(b.webhooks) : normalizeWebhooks(current.webhooks),
    deployment_environments: has("deployment_environments")
      ? normalizeStringArray(b.deployment_environments)
      : normalizeStringArray(current.deployment_environments),
    pages_enabled: has("pages_enabled") ? Boolean(b.pages_enabled) : Boolean(current.pages_enabled),
    pages_note: has("pages_note")
      ? b.pages_note == null
        ? null
        : String(b.pages_note)
      : current.pages_note == null
        ? null
        : String(current.pages_note),
    advanced_security: has("advanced_security")
      ? mergeAdvancedSecurityPatch(current.advanced_security, b.advanced_security)
      : normalizeAdvancedSecurity(current.advanced_security),
    deploy_keys: has("deploy_keys") ? normalizeDeployKeys(b.deploy_keys) : normalizeDeployKeys(current.deploy_keys),
    repository_secrets: has("repository_secrets")
      ? mergeRepoSecrets(current.repository_secrets, b.repository_secrets)
      : normalizeRepoSecrets(current.repository_secrets),
    github_apps: has("github_apps") ? normalizeGithubApps(b.github_apps) : normalizeGithubApps(current.github_apps),
    email_notifications: has("email_notifications")
      ? {
          ...normalizeEmailNotifications(current.email_notifications),
          ...normalizeEmailNotifications(b.email_notifications),
        }
      : normalizeEmailNotifications(current.email_notifications),
    updated_at: new Date().toISOString(),
  };

  // GitHub-like guardrail: at least one merge strategy must remain enabled.
  if (!update.allow_merge_commit && !update.allow_squash_merge && !update.allow_rebase_merge) {
    return NextResponse.json(
      { error: "At least one pull request merge method must be enabled." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("project_settings")
    .upsert(update, { onConflict: "project_id", ignoreDuplicates: false })
    .select(SETTINGS_SELECT)
    .maybeSingle();
  if (error) {
    const msg = String(error.message || "");
    if (isMissingSettingsTable(msg)) {
      return NextResponse.json({ error: "project_settings table is not deployed yet. Apply latest migration." }, { status: 503 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  return NextResponse.json({ ok: true, settings: data ?? update });
}

