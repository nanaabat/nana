"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangelogRow, TeamNewsRow } from "@/lib/db/team-content";

type ContentKind = "changelog" | "team_news";

type ChangelogForm = {
  slug: string;
  era: string;
  date: string;
  date_label: string;
  title: string;
  teaser: string;
  what_it_is: string;
  how_to_use: string;
  published: boolean;
};

type TeamNewsForm = {
  slug: string;
  tag: string;
  date: string;
  date_label: string;
  title: string;
  teaser: string;
  thoughts: string;
  building: string;
  community: string;
  published: boolean;
};

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const EMPTY_CHANGELOG: ChangelogForm = {
  slug: "",
  era: "Now",
  date: new Date().toISOString().slice(0, 10),
  date_label: todayLabel(),
  title: "",
  teaser: "",
  what_it_is: "",
  how_to_use: "",
  published: false,
};

const EMPTY_TEAM_NEWS: TeamNewsForm = {
  slug: "",
  tag: "Community",
  date: new Date().toISOString().slice(0, 10),
  date_label: todayLabel(),
  title: "",
  teaser: "",
  thoughts: "",
  building: "",
  community: "",
  published: false,
};

function slugFromTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function linesFromText(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const COPY = {
  changelog: {
    label: "Changelog",
    destination: "Landing page · Changelog strip",
    destinationHref: "/#changelog",
    publicBase: "/changelog",
    newButton: "New feature note",
    emptyTitle: "No changelog entries yet",
    emptyBody: "Import the bundled changelog or write a new feature note. Published entries appear on the landing changelog strip.",
  },
  team_news: {
    label: "Team news",
    destination: "Landing page · Time travel through thoughts",
    destinationHref: "/#time-travel",
    publicBase: "/time-travel",
    newButton: "New team note",
    emptyTitle: "No team notes yet",
    emptyBody: "Import bundled notes or write a new one. Published notes appear in Time travel through thoughts on the landing page.",
  },
} as const;

export function AdminContentPublisher({ kind }: { kind: ContentKind }) {
  const apiBase = kind === "changelog" ? "/api/admin/changelog" : "/api/admin/team-news";
  const copy = COPY[kind];

  const [items, setItems] = useState<(ChangelogRow | TeamNewsRow)[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [changelogForm, setChangelogForm] = useState<ChangelogForm>(EMPTY_CHANGELOG);
  const [teamForm, setTeamForm] = useState<TeamNewsForm>(EMPTY_TEAM_NEWS);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiBase, { credentials: "include" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Failed to load (${res.status})`);
      }
      const body = (await res.json()) as { items: (ChangelogRow | TeamNewsRow)[] };
      setItems(body.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void load();
    setEditingId(null);
    setChangelogForm(EMPTY_CHANGELOG);
    setTeamForm(EMPTY_TEAM_NEWS);
    setNotice(null);
  }, [kind, load]);

  const editingItem = useMemo(
    () => items.find((item) => item.id === editingId) ?? null,
    [items, editingId]
  );

  const publishedCount = items.filter((i) => i.published).length;
  const draftCount = items.length - publishedCount;

  function startNew() {
    setEditingId(null);
    setChangelogForm(EMPTY_CHANGELOG);
    setTeamForm(EMPTY_TEAM_NEWS);
    setNotice(null);
  }

  function startEdit(item: ChangelogRow | TeamNewsRow) {
    setEditingId(item.id);
    setNotice(null);
    if (kind === "changelog") {
      const row = item as ChangelogRow;
      setChangelogForm({
        slug: row.slug,
        era: row.era,
        date: row.date,
        date_label: row.dateLabel,
        title: row.title,
        teaser: row.teaser,
        what_it_is: row.whatItIs,
        how_to_use: row.howToUse.join("\n"),
        published: row.published,
      });
    } else {
      const row = item as TeamNewsRow;
      setTeamForm({
        slug: row.slug,
        tag: row.tag,
        date: row.date,
        date_label: row.dateLabel,
        title: row.title,
        teaser: row.teaser,
        thoughts: row.thoughts.join("\n"),
        building: row.building?.join("\n") ?? "",
        community: row.community ?? "",
        published: row.published,
      });
    }
  }

  async function save(publishOverride?: boolean) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const base =
        kind === "changelog"
          ? { ...changelogForm, how_to_use: linesFromText(changelogForm.how_to_use) }
          : {
              ...teamForm,
              thoughts: linesFromText(teamForm.thoughts),
              building: linesFromText(teamForm.building),
              community: teamForm.community.trim() || undefined,
            };
      const payload =
        publishOverride === undefined ? base : { ...base, published: publishOverride };

      const res = await fetch(editingId ? `${apiBase}/${editingId}` : apiBase, {
        method: editingId ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Save failed (${res.status})`);
      }

      await load();
      setNotice(
        publishOverride
          ? "Published — live on the landing page."
          : editingId
            ? "Saved."
            : "Created."
      );
      if (!editingId) startNew();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item: ChangelogRow | TeamNewsRow) {
    setError(null);
    const res = await fetch(`${apiBase}/${item.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !item.published }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Publish toggle failed");
      return;
    }
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this entry? This cannot be undone.")) return;
    setError(null);
    const res = await fetch(`${apiBase}/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Delete failed");
      return;
    }
    if (editingId === id) startNew();
    await load();
  }

  async function seedBundled() {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/content/seed", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Seed failed");
      return;
    }
    const body = await res.json().catch(() => ({ created: 0 }));
    setNotice(`Imported ${body.created ?? 0} bundled ${copy.label.toLowerCase()} entr${(body.created ?? 0) === 1 ? "y" : "ies"}.`);
    await load();
  }

  function onTitleChange(title: string) {
    if (kind === "changelog") {
      setChangelogForm((prev) => ({
        ...prev,
        title,
        slug: editingId ? prev.slug : prev.slug || slugFromTitle(title),
      }));
    } else {
      setTeamForm((prev) => ({
        ...prev,
        title,
        slug: editingId ? prev.slug : prev.slug || slugFromTitle(title),
      }));
    }
  }

  const preview =
    kind === "changelog"
      ? {
          pill: changelogForm.era || "Now",
          date: changelogForm.date_label || todayLabel(),
          title: changelogForm.title || "Untitled feature",
          body: changelogForm.teaser || "Add a teaser to describe this feature…",
        }
      : {
          pill: teamForm.tag || "Community",
          date: teamForm.date_label || todayLabel(),
          title: teamForm.title || "Untitled note",
          body: teamForm.teaser || "Add a teaser for this team note…",
        };

  return (
    <div className="esi-admin-publish">
      <div className="esi-admin-publish__head">
        <div className="esi-admin-publish__head-meta">
          <span className="esi-admin-publish__dest">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {copy.destination}
          </span>
          <span className="esi-admin-publish__counts">
            <span className="is-live">{publishedCount} live</span>
            <span className="esi-admin-publish__count-sep">·</span>
            <span className="is-draft">{draftCount} draft</span>
          </span>
        </div>
        <div className="esi-admin-publish__toolbar">
          <a className="esi-btn esi-btn--ghost" href={copy.destinationHref} target="_blank" rel="noreferrer">
            View on landing
          </a>
          <button type="button" className="esi-btn esi-btn--ghost" onClick={() => void seedBundled()}>
            Import bundled
          </button>
          <button type="button" className="esi-btn esi-btn--ghost" onClick={() => void load()}>
            Refresh
          </button>
          <button type="button" className="esi-btn esi-btn--primary" onClick={() => startNew()}>
            + {copy.newButton}
          </button>
        </div>
      </div>

      {notice ? <div className="esi-admin__notice" role="status">{notice}</div> : null}
      {error ? (
        <div className="esi-admin__error" role="alert">
          {error}
          <p className="esi-admin__error-hint">
            Run migration <code>20260618130000_team_content_publishing.sql</code> and set{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code>.
          </p>
        </div>
      ) : null}

      <div className="esi-admin-publish__layout">
        {/* Entry list */}
        <section className="esi-admin__panel esi-admin-publish__list-panel" aria-label={`${copy.label} entries`}>
          <h2 className="esi-admin__panel-title">{copy.label} entries</h2>
          {loading ? <p className="esi-admin__empty">Loading…</p> : null}
          {!loading && items.length === 0 ? (
            <div className="esi-admin-publish__empty">
              <p className="esi-admin-publish__empty-title">{copy.emptyTitle}</p>
              <p className="esi-admin__empty">{copy.emptyBody}</p>
            </div>
          ) : null}
          <ul className="esi-admin-publish__list">
            {items.map((item) => (
              <li
                key={item.id}
                className={`esi-admin-publish__item${editingId === item.id ? " is-editing" : ""}`}
              >
                <button
                  type="button"
                  className="esi-admin-publish__item-main"
                  onClick={() => startEdit(item)}
                >
                  <span className="esi-admin-publish__item-title">{item.title}</span>
                  <span className="esi-admin-publish__item-meta">
                    <span className={`esi-admin-publish__status ${item.published ? "is-live" : "is-draft"}`}>
                      <span className="esi-admin-publish__status-dot" aria-hidden />
                      {item.published ? "Live" : "Draft"}
                    </span>
                    <span>{item.dateLabel}</span>
                    <span className="esi-admin-publish__slug">/{item.slug}</span>
                  </span>
                </button>
                <div className="esi-admin-publish__item-actions">
                  {item.published ? (
                    <a
                      href={`${copy.publicBase}/${item.slug}`}
                      className="esi-icon-btn"
                      target="_blank"
                      rel="noreferrer"
                      title="View live"
                    >
                      ↗
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className={`esi-icon-btn${item.published ? " is-on" : ""}`}
                    onClick={() => void togglePublish(item)}
                    title={item.published ? "Unpublish" : "Publish"}
                  >
                    {item.published ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    className="esi-icon-btn is-danger"
                    onClick={() => void remove(item.id)}
                    title="Delete"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Editor + preview */}
        <section className="esi-admin-publish__editor" aria-label={editingId ? "Edit entry" : "New entry"}>
          <div className="esi-admin__panel">
            <div className="esi-admin-publish__editor-head">
              <h2 className="esi-admin__panel-title">
                {editingId ? "Edit entry" : `New ${copy.label.toLowerCase()}`}
              </h2>
              {editingId ? (
                <button type="button" className="esi-btn esi-btn--ghost esi-btn--sm" onClick={startNew}>
                  Cancel edit
                </button>
              ) : null}
            </div>

            {kind === "changelog" ? (
              <form
                className="esi-admin-publish__form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <label>
                  <span className="esi-admin-publish__field-label">Title</span>
                  <input value={changelogForm.title} onChange={(e) => onTitleChange(e.target.value)} placeholder="Pair once. Commit from disk." required />
                </label>
                <div className="esi-admin-publish__row">
                  <label>
                    <span className="esi-admin-publish__field-label">Slug</span>
                    <input value={changelogForm.slug} onChange={(e) => setChangelogForm((p) => ({ ...p, slug: e.target.value }))} placeholder="pair-and-commit" required />
                  </label>
                  <label>
                    <span className="esi-admin-publish__field-label">Era pill</span>
                    <input value={changelogForm.era} onChange={(e) => setChangelogForm((p) => ({ ...p, era: e.target.value }))} placeholder="Now" />
                  </label>
                </div>
                <div className="esi-admin-publish__row">
                  <label>
                    <span className="esi-admin-publish__field-label">Date</span>
                    <input
                      type="date"
                      value={changelogForm.date}
                      onChange={(e) =>
                        setChangelogForm((p) => ({
                          ...p,
                          date: e.target.value,
                          date_label: e.target.value
                            ? new Date(e.target.value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                            : p.date_label,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="esi-admin-publish__field-label">Date label</span>
                    <input value={changelogForm.date_label} onChange={(e) => setChangelogForm((p) => ({ ...p, date_label: e.target.value }))} required />
                  </label>
                </div>
                <label>
                  <span className="esi-admin-publish__field-label">Teaser <span className="esi-admin-publish__hint">shown on the landing card</span></span>
                  <textarea rows={2} value={changelogForm.teaser} onChange={(e) => setChangelogForm((p) => ({ ...p, teaser: e.target.value }))} />
                </label>
                <label>
                  <span className="esi-admin-publish__field-label">What it is</span>
                  <textarea rows={3} value={changelogForm.what_it_is} onChange={(e) => setChangelogForm((p) => ({ ...p, what_it_is: e.target.value }))} />
                </label>
                <label>
                  <span className="esi-admin-publish__field-label">How to use <span className="esi-admin-publish__hint">one step per line</span></span>
                  <textarea rows={5} value={changelogForm.how_to_use} onChange={(e) => setChangelogForm((p) => ({ ...p, how_to_use: e.target.value }))} />
                </label>

                <div className="esi-admin-publish__form-actions">
                  <button type="submit" className="esi-btn esi-btn--ghost" disabled={saving}>
                    {saving ? "Saving…" : "Save draft"}
                  </button>
                  <button type="button" className="esi-btn esi-btn--primary" disabled={saving} onClick={() => void save(true)}>
                    {saving ? "Publishing…" : "Publish to landing"}
                  </button>
                </div>
              </form>
            ) : (
              <form
                className="esi-admin-publish__form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <label>
                  <span className="esi-admin-publish__field-label">Title</span>
                  <input value={teamForm.title} onChange={(e) => onTitleChange(e.target.value)} placeholder="On disk, on the web — pair once, sync forever" required />
                </label>
                <div className="esi-admin-publish__row">
                  <label>
                    <span className="esi-admin-publish__field-label">Slug</span>
                    <input value={teamForm.slug} onChange={(e) => setTeamForm((p) => ({ ...p, slug: e.target.value }))} placeholder="disk-meets-web" required />
                  </label>
                  <label>
                    <span className="esi-admin-publish__field-label">Tag pill</span>
                    <input value={teamForm.tag} onChange={(e) => setTeamForm((p) => ({ ...p, tag: e.target.value }))} placeholder="Community" />
                  </label>
                </div>
                <div className="esi-admin-publish__row">
                  <label>
                    <span className="esi-admin-publish__field-label">Date</span>
                    <input
                      type="date"
                      value={teamForm.date}
                      onChange={(e) =>
                        setTeamForm((p) => ({
                          ...p,
                          date: e.target.value,
                          date_label: e.target.value
                            ? new Date(e.target.value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                            : p.date_label,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="esi-admin-publish__field-label">Date label</span>
                    <input value={teamForm.date_label} onChange={(e) => setTeamForm((p) => ({ ...p, date_label: e.target.value }))} required />
                  </label>
                </div>
                <label>
                  <span className="esi-admin-publish__field-label">Teaser <span className="esi-admin-publish__hint">shown on the landing card</span></span>
                  <textarea rows={2} value={teamForm.teaser} onChange={(e) => setTeamForm((p) => ({ ...p, teaser: e.target.value }))} />
                </label>
                <label>
                  <span className="esi-admin-publish__field-label">Thoughts <span className="esi-admin-publish__hint">one paragraph per line</span></span>
                  <textarea rows={5} value={teamForm.thoughts} onChange={(e) => setTeamForm((p) => ({ ...p, thoughts: e.target.value }))} />
                </label>
                <label>
                  <span className="esi-admin-publish__field-label">Building <span className="esi-admin-publish__hint">optional, one item per line</span></span>
                  <textarea rows={3} value={teamForm.building} onChange={(e) => setTeamForm((p) => ({ ...p, building: e.target.value }))} />
                </label>
                <label>
                  <span className="esi-admin-publish__field-label">Community line <span className="esi-admin-publish__hint">optional</span></span>
                  <textarea rows={2} value={teamForm.community} onChange={(e) => setTeamForm((p) => ({ ...p, community: e.target.value }))} />
                </label>

                <div className="esi-admin-publish__form-actions">
                  <button type="submit" className="esi-btn esi-btn--ghost" disabled={saving}>
                    {saving ? "Saving…" : "Save draft"}
                  </button>
                  <button type="button" className="esi-btn esi-btn--primary" disabled={saving} onClick={() => void save(true)}>
                    {saving ? "Publishing…" : "Publish to landing"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Live landing preview */}
          <div className="esi-admin__panel esi-admin-publish__preview-panel">
            <p className="esi-admin-publish__preview-label">
              Landing preview
              <span>{copy.destination}</span>
            </p>
            <div className="esi-landing-card">
              <div className="esi-landing-card__meta">
                <span className="esi-landing-card__pill">{preview.pill}</span>
                <span className="esi-landing-card__date">{preview.date}</span>
              </div>
              <p className="esi-landing-card__title">{preview.title}</p>
              <p className="esi-landing-card__body">{preview.body}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
