"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import {
  ADMIN_CONSOLES,
  ADMIN_CONSOLE_CATEGORY_LABELS,
  consoleVisible,
  getConsole,
  type AdminConsoleDef,
} from "@/lib/admin/consoles";
import type { AdminCapability } from "@/lib/admin/team-access";
import type {
  AdminLauncherPrefs,
  CustomAdminConsole,
} from "@/lib/db/admin-studio";
import { customConsolePath } from "@/lib/db/admin-studio";

type Props = {
  adminEmail: string;
  capabilities: AdminCapability[];
};

type LauncherCard = {
  key: string;
  label: string;
  path: string;
  blurb: string;
  accent?: string | null;
  status: "live" | "shell";
  builtin?: AdminConsoleDef;
  custom?: CustomAdminConsole;
};

export function AdminStudioConsole({ adminEmail, capabilities }: Props) {
  const console = getConsole("studio");
  const [custom, setCustom] = useState<CustomAdminConsole[]>([]);
  const [prefs, setPrefs] = useState<AdminLauncherPrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [slug, setSlug] = useState("");
  const [label, setLabel] = useState("");
  const [blurb, setBlurb] = useState("");
  const [accent, setAccent] = useState("#94a3b8");
  const [bodyMd, setBodyMd] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/consoles-studio", { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Could not load Studio");
        return;
      }
      setCustom((data.custom as CustomAdminConsole[]) ?? []);
      setPrefs((data.prefs as AdminLauncherPrefs) ?? null);
    } catch {
      setError("Network error loading Studio");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const cards: LauncherCard[] = useMemo(() => {
    const built = ADMIN_CONSOLES.filter((c) => consoleVisible(c, capabilities)).map(
      (c) => ({
        key: c.id,
        label: c.label,
        path: c.path,
        blurb: c.blurb,
        accent: prefs?.accents?.[c.id] ?? c.accent,
        status: c.status,
        builtin: c,
      }),
    );
    const customs = custom.map((c) => ({
      key: `custom:${c.slug}`,
      label: c.label,
      path: customConsolePath(c.slug),
      blurb: c.blurb,
      accent: prefs?.accents?.[`custom:${c.slug}`] ?? c.accent,
      status: "shell" as const,
      custom: c,
    }));
    const all = [...built, ...customs];
    const hidden = new Set(prefs?.hidden_ids ?? []);
    const visible = all.filter((c) => !hidden.has(c.key));
    const order = prefs?.card_order ?? [];
    if (!order.length) return visible;
    const rank = new Map(order.map((id, i) => [id, i]));
    return [...visible].sort((a, b) => {
      const ra = rank.has(a.key) ? rank.get(a.key)! : 999;
      const rb = rank.has(b.key) ? rank.get(b.key)! : 999;
      if (ra !== rb) return ra - rb;
      return a.label.localeCompare(b.label);
    });
  }, [capabilities, custom, prefs]);

  async function post(action: string, payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/consoles-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Action failed");
        return false;
      }
      await load();
      return true;
    } catch {
      setError("Network error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createConsole() {
    const ok = await post("create_console", {
      slug,
      label,
      blurb,
      accent,
      body_md: bodyMd,
    });
    if (ok) {
      setSlug("");
      setLabel("");
      setBlurb("");
      setBodyMd("");
    }
  }

  async function savePrefsPatch(patch: Partial<AdminLauncherPrefs>) {
    await post("save_prefs", {
      layout: patch.layout ?? prefs?.layout,
      hero_title: patch.hero_title !== undefined ? patch.hero_title : prefs?.hero_title,
      hero_lede: patch.hero_lede !== undefined ? patch.hero_lede : prefs?.hero_lede,
      card_order: patch.card_order ?? prefs?.card_order,
      hidden_ids: patch.hidden_ids ?? prefs?.hidden_ids,
      accents: patch.accents ?? prefs?.accents,
      group_by_category:
        patch.group_by_category !== undefined
          ? patch.group_by_category
          : prefs?.group_by_category,
    });
  }

  function moveCard(key: string, dir: -1 | 1) {
    const keys = cards.map((c) => c.key);
    const idx = keys.indexOf(key);
    if (idx < 0) return;
    const j = idx + dir;
    if (j < 0 || j >= keys.length) return;
    const next = [...keys];
    const tmp = next[idx]!;
    next[idx] = next[j]!;
    next[j] = tmp;
    void savePrefsPatch({ card_order: next });
  }

  function toggleHidden(key: string) {
    const hidden = new Set(prefs?.hidden_ids ?? []);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    void savePrefsPatch({ hidden_ids: [...hidden] });
  }

  function setAccentFor(key: string, color: string) {
    void savePrefsPatch({
      accents: { ...(prefs?.accents ?? {}), [key]: color },
    });
  }

  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      {error ? (
        <p className="esi-admin__error" role="alert" style={{ margin: "0 1.25rem" }}>
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="esi-admin__lede" style={{ padding: "0 1.25rem" }}>
          Loading Studio…
        </p>
      ) : (
        <>
          <section
            className="esi-admin__panel"
            style={{ margin: "0 1.25rem 1rem", padding: "1.25rem" }}
          >
            <p className="esi-admin__panel-title">Launcher design</p>
            <p className="esi-admin__lede">
              Your prefs only — other admins keep their own layout. Categories:{" "}
              {Object.values(ADMIN_CONSOLE_CATEGORY_LABELS).join(" · ")}.
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                marginTop: 12,
                alignItems: "flex-end",
              }}
            >
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Layout
                <select
                  value={prefs?.layout ?? "grid"}
                  disabled={busy}
                  onChange={(e) =>
                    void savePrefsPatch({
                      layout: e.target.value as AdminLauncherPrefs["layout"],
                    })
                  }
                >
                  <option value="grid">Grid</option>
                  <option value="list">List</option>
                  <option value="dense">Dense</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13, minWidth: 200 }}>
                Hero title
                <input
                  value={prefs?.hero_title ?? ""}
                  placeholder="Consoles"
                  disabled={busy}
                  onChange={(e) =>
                    setPrefs((p) =>
                      p ? { ...p, hero_title: e.target.value || null } : p,
                    )
                  }
                  onBlur={() =>
                    void savePrefsPatch({ hero_title: prefs?.hero_title ?? null })
                  }
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13, flex: 1, minWidth: 240 }}>
                Hero lede
                <input
                  value={prefs?.hero_lede ?? ""}
                  placeholder="Separate bodies for each company system…"
                  disabled={busy}
                  onChange={(e) =>
                    setPrefs((p) =>
                      p ? { ...p, hero_lede: e.target.value || null } : p,
                    )
                  }
                  onBlur={() =>
                    void savePrefsPatch({ hero_lede: prefs?.hero_lede ?? null })
                  }
                />
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={prefs?.group_by_category !== false}
                  disabled={busy}
                  onChange={(e) =>
                    void savePrefsPatch({ group_by_category: e.target.checked })
                  }
                />
                Group by category
              </label>
              <Link href="/admin" className="esi-admin__refresh">
                Preview launcher →
              </Link>
            </div>
          </section>

          <section
            className="esi-admin__panel"
            style={{ margin: "0 1.25rem 1rem", padding: "1.25rem" }}
          >
            <p className="esi-admin__panel-title">Reorder · accents · hide</p>
            <ul style={{ listStyle: "none", margin: "0.75rem 0 0", padding: 0 }}>
              {cards.map((c) => (
                <li
                  key={c.key}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    alignItems: "center",
                    padding: "0.45rem 0",
                    borderTop: "1px solid rgba(128,128,128,0.18)",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      background: c.accent || "#94a3b8",
                    }}
                  />
                  <strong style={{ minWidth: 100 }}>{c.label}</strong>
                  <span style={{ fontSize: 12, opacity: 0.6 }}>{c.path}</span>
                  <input
                    type="color"
                    value={normalizeColor(c.accent)}
                    disabled={busy}
                    onChange={(e) => setAccentFor(c.key, e.target.value)}
                    title="Accent"
                  />
                  <button
                    type="button"
                    className="esi-admin__refresh"
                    disabled={busy}
                    onClick={() => moveCard(c.key, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="esi-admin__refresh"
                    disabled={busy}
                    onClick={() => moveCard(c.key, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="esi-admin__refresh"
                    disabled={busy}
                    onClick={() => toggleHidden(c.key)}
                  >
                    {(prefs?.hidden_ids ?? []).includes(c.key) ? "Show" : "Hide"}
                  </button>
                  {c.custom ? (
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy}
                      onClick={() => void post("delete_console", { id: c.custom!.id })}
                    >
                      Delete
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            {(prefs?.hidden_ids?.length ?? 0) > 0 ? (
              <p className="esi-admin__lede" style={{ marginTop: 10, fontSize: 13 }}>
                Hidden: {(prefs?.hidden_ids ?? []).join(", ")} — use Show above to restore.
              </p>
            ) : null}
          </section>

          <section
            className="esi-admin__panel"
            style={{ margin: "0 1.25rem 2rem", padding: "1.25rem" }}
          >
            <p className="esi-admin__panel-title">Add a console</p>
            <p className="esi-admin__lede">
              Creates a shell at <code>/admin/c/your-slug</code>. Put notes or a checklist in the
              body — wire real tools later.
            </p>
            <div
              style={{
                display: "grid",
                gap: 10,
                marginTop: 12,
                maxWidth: 560,
              }}
            >
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Slug
                <input
                  value={slug}
                  placeholder="ops-playbook"
                  disabled={busy}
                  onChange={(e) =>
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "")
                        .slice(0, 48),
                    )
                  }
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Label
                <input
                  value={label}
                  placeholder="Ops playbook"
                  disabled={busy}
                  onChange={(e) => setLabel(e.target.value.slice(0, 80))}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Blurb
                <input
                  value={blurb}
                  placeholder="One line for the launcher card"
                  disabled={busy}
                  onChange={(e) => setBlurb(e.target.value.slice(0, 280))}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Accent
                <input
                  type="color"
                  value={normalizeColor(accent)}
                  disabled={busy}
                  onChange={(e) => setAccent(e.target.value)}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Body
                <textarea
                  value={bodyMd}
                  rows={6}
                  placeholder="What belongs in this console…"
                  disabled={busy}
                  onChange={(e) => setBodyMd(e.target.value.slice(0, 20000))}
                />
              </label>
              <button
                type="button"
                className="esi-admin__refresh"
                disabled={busy || !slug || !label}
                onClick={() => void createConsole()}
              >
                Create console
              </button>
            </div>
          </section>
        </>
      )}
    </AdminConsoleShell>
  );
}

function normalizeColor(raw?: string | null): string {
  if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return "#94a3b8";
}
