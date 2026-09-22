"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { canMergePr, canOpenPr, canReviewPr, type ProjectRole } from "@/lib/projects/vault-membership";
import { reviewMergeCopy, reviewStatusLabel } from "@/lib/projects/vault-reviews";
import { THREAD_LINE_COPY, vaultLineHref } from "@/lib/projects/line";
import { OFFICE_HOURS_TAB_COPY } from "@/lib/projects/vault-process";
import { isOpenPinupStatus, checkNameLabel } from "@/lib/projects/vault-process";
import { filterByVaultSearch } from "@/lib/projects/vault-search";
import Link from "next/link";

type PrRow = {
  id: string;
  title: string;
  status: string;
  source_branch: string;
  target_branch: string;
  description: string | null;
  created_at: string;
  created_by: string;
  approvals_required?: number;
};

type CommentRow = {
  id: string;
  body: string;
  created_at: string;
  author_user_id?: string;
};
type CheckRow = { check_name: string; status: string; severity: string; summary: string };
type ReviewRow = {
  id?: string;
  decision?: string;
  body?: string | null;
  created_at?: string;
  reviewer_user_id?: string;
};

type DetailTab = "changes" | "description" | "seals" | "checks" | "reviews";

type Props = {
  projectId: string;
  role: ProjectRole | string;
  initialPinupId?: string | null;
  searchQuery?: string;
};

function shortHandle(id: string | null | undefined): string {
  const raw = String(id || "").trim();
  if (!raw) return "someone";
  if (raw.includes("-") && raw.length > 12) return raw.slice(0, 8);
  return raw.length > 14 ? `${raw.slice(0, 10)}…` : raw;
}

function ohNumber(id: string): string {
  const compact = String(id || "").replace(/-/g, "");
  return compact.slice(0, 6).toUpperCase() || "------";
}

function relativeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 60) return `${mins || 1}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

/**
 * Office Hours as Cursor-style PR surface: OH #, lane flow, Changes / Description /
 * Seals / Checks / Reviews (crits), with committer-style usernames on the timeline.
 */
export function VaultReviewsPanel({ projectId, role, initialPinupId, searchQuery = "" }: Props) {
  const r = role as ProjectRole;
  const [items, setItems] = useState<PrRow[]>([]);
  const [selected, setSelected] = useState<string | null>(initialPinupId || null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [detailTab, setDetailTab] = useState<DetailTab>("reviews");
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/pull-requests`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      pull_requests?: PrRow[];
      error?: string;
      reviews_enabled?: boolean;
    };
    if (!res.ok) {
      setError(json.error || "Could not load Office Hours.");
      return;
    }
    setItems(
      (Array.isArray(json.pull_requests) ? json.pull_requests : []).filter((p) =>
        isOpenPinupStatus(p.status),
      ),
    );
    setError(json.reviews_enabled === false ? "Office Hours are not in your feature ring yet." : null);
  }, [projectId]);

  const openDetail = useCallback(
    async (id: string) => {
      setSelected(id);
      setDetailTab("reviews");
      const res = await fetch(`/api/projects/${projectId}/pull-requests/${id}`, { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as {
        comments?: CommentRow[];
        checks?: CheckRow[];
        reviews?: ReviewRow[];
        error?: string;
      };
      setComments(Array.isArray(json.comments) ? json.comments : []);
      setChecks(Array.isArray(json.checks) ? json.checks : []);
      setReviews(Array.isArray(json.reviews) ? json.reviews : []);
    },
    [projectId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const want = String(initialPinupId || "").trim();
    if (!want) return;
    void openDetail(want);
  }, [initialPinupId, openDetail]);

  async function openReview() {
    setMsg(null);
    const res = await fetch(`/api/projects/${projectId}/pull-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        source_branch: source.trim(),
        target_branch: "main",
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; pull_request?: { id?: string } };
    if (!res.ok) {
      setMsg(json.error || "Could not start Office Hours.");
      return;
    }
    setTitle("");
    setSource("");
    await load();
    const newId = json.pull_request?.id;
    if (newId) void openDetail(newId);
  }

  async function comment(prId: string) {
    const body = draft.trim();
    if (!body) return;
    const res = await fetch(`/api/projects/${projectId}/pinups/${prId}/critiques`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setMsg(json.error || "Could not save critique.");
      return;
    }
    setDraft("");
    await openDetail(prId);
  }

  async function merge(prId: string) {
    setMsg(null);
    const res = await fetch(`/api/projects/${projectId}/pull-requests/${prId}/merge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setMsg(json.message || json.error || (res.ok ? "Folded. Moved to Pinup." : "Fold blocked."));
    if (res.ok) {
      setSelected(null);
      setComments([]);
      setChecks([]);
      setReviews([]);
    }
    await load();
  }

  const selectedRow = items.find((p) => p.id === selected) || null;
  const mergeHint = reviewMergeCopy(selectedRow?.source_branch || selectedRow?.title || "");
  const humanCheck = checks.find((c) => c.check_name === "format_capability_gate" && c.status === "fail");
  const filteredItems = useMemo(
    () => filterByVaultSearch(items, searchQuery),
    [items, searchQuery],
  );
  const checksPass = checks.length > 0 && checks.every((c) => c.status === "pass");
  const checksLabel =
    checks.length === 0
      ? "Checks"
      : checksPass
        ? `All Checks Passed ${checks.filter((c) => c.status === "pass").length}/${checks.length}`
        : `Checks ${checks.filter((c) => c.status === "pass").length}/${checks.length}`;

  return (
    <section className="esi-vault-oh">
      {!selectedRow ? (
        <>
          <div className="esi-vault-oh__list-head">
            <div>
              <p className="esi-vault-desk__kicker">Office Hours</p>
              <p className="esi-vault-desk__lede">{OFFICE_HOURS_TAB_COPY}</p>
            </div>
            <div className="esi-vault-desk__head-actions">
              <Link href={`/projects/${projectId}?tab=checks`} className="esi-vault-desk__chip">
                Checks
              </Link>
              <Link href={`/projects/${projectId}?tab=crit`} className="esi-vault-desk__chip">
                Crit
              </Link>
              <Link href={`/projects/${projectId}?tab=pinups`} className="esi-vault-desk__chip">
                Pinup
              </Link>
              <Link href={vaultLineHref(projectId)} className="esi-vault-desk__chip">
                Line
              </Link>
            </div>
          </div>
          {error ? <p className="esi-vault-hub__warn">{error}</p> : null}
          {canOpenPr(r) ? (
            <div className="esi-vault-oh__compose">
              <input
                className="esi-vault-hub__input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Office Hours title"
              />
              <input
                className="esi-vault-hub__input"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="From lane → main"
              />
              <Button type="button" onClick={() => void openReview()}>
                Start Office Hours
              </Button>
            </div>
          ) : (
            <p className="esi-vault-hub__lede">Your role cannot open Office Hours.</p>
          )}
          {filteredItems.length === 0 ? (
            <p className="esi-vault-hub__lede">
              {searchQuery.trim()
                ? "No Office Hours match your search."
                : "No open Office Hours. Folded work is on Pinup."}
            </p>
          ) : null}
          <ul className="esi-vault-oh__list">
            {filteredItems.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="esi-vault-oh__row"
                  onClick={() => void openDetail(p.id)}
                >
                  <span className="esi-vault-oh__badge">{reviewStatusLabel(p.status)}</span>
                  <span className="esi-vault-oh__row-title">
                    <span className="esi-vault-oh__num">OH #{ohNumber(p.id)}</span> {p.title}
                  </span>
                  <span className="esi-vault-oh__row-meta">
                    {p.source_branch || "lane"} → {p.target_branch || "main"} ·{" "}
                    {shortHandle(p.created_by)} · {relativeAgo(p.created_at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="esi-vault-oh__detail">
          <button type="button" className="esi-vault-oh__back" onClick={() => setSelected(null)}>
            ← All Office Hours
          </button>
          <div className="esi-vault-oh__hero">
            <span className="esi-vault-oh__badge">{reviewStatusLabel(selectedRow.status)}</span>
            <p className="esi-vault-oh__lanes">
              {selectedRow.source_branch || "lane"} → {selectedRow.target_branch || "main"}
            </p>
            <h2 className="esi-vault-oh__title">
              {selectedRow.title}{" "}
              <span className="esi-vault-oh__num">#{ohNumber(selectedRow.id)}</span>
            </h2>
          </div>

          <nav className="esi-vault-oh__tabs" aria-label="Office Hours sections">
            {(
              [
                ["changes", "Changes"],
                ["description", "Description"],
                ["seals", "Seals"],
                ["checks", checksLabel],
                ["reviews", `Reviews${comments.length ? ` ${comments.length}` : ""}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`esi-vault-oh__tab${detailTab === id ? " is-active" : ""}`}
                onClick={() => setDetailTab(id)}
              >
                {id === "checks" && checksPass ? (
                  <span className="esi-vault-oh__check-ok" aria-hidden>
                    ✓
                  </span>
                ) : null}
                {label}
              </button>
            ))}
          </nav>

          {detailTab === "changes" ? (
            <div className="esi-vault-oh__pane">
              <p className="esi-vault-hub__lede">
                Changes for this OH — open Moments Compare or Seals on the vault stage.
              </p>
              <div className="esi-vault-oh__actions">
                <Link
                  href={`/projects/${projectId}?tab=chronicle&view=moments`}
                  className="esi-vault-desk__chip"
                >
                  Moments · Changes
                </Link>
                <Link
                  href={`/projects/${projectId}?tab=chronicle&view=seals`}
                  className="esi-vault-desk__chip"
                >
                  Seals
                </Link>
                <Link href={`/projects/${projectId}?tab=line`} className="esi-vault-desk__chip">
                  Line
                </Link>
                <Link href={`/projects/${projectId}?tab=pinups`} className="esi-vault-desk__chip">
                  PinUps
                </Link>
              </div>
              <p className="esi-vault-oh__lane-line">
                {selectedRow.source_branch || "lane"} → {selectedRow.target_branch || "main"}
              </p>
            </div>
          ) : null}

          {detailTab === "description" ? (
            <div className="esi-vault-oh__pane">
              {selectedRow.description ? (
                <p className="esi-vault-hub__lede">{selectedRow.description}</p>
              ) : (
                <p className="esi-vault-hub__lede">No description yet.</p>
              )}
              {humanCheck || mergeHint.human_required ? (
                <p className="esi-vault-hub__warn">{mergeHint.message}</p>
              ) : (
                <p className="esi-vault-hub__lede">{mergeHint.message}</p>
              )}
            </div>
          ) : null}

          {detailTab === "seals" ? (
            <div className="esi-vault-oh__pane">
              <ul className="esi-vault-oh__timeline">
                <li className="esi-vault-oh__event">
                  <span className="esi-vault-oh__dot" aria-hidden />
                  <div>
                    <strong>{shortHandle(selectedRow.created_by)}</strong> opened this OH{" "}
                    {relativeAgo(selectedRow.created_at)}
                  </div>
                </li>
                <li className="esi-vault-oh__event">
                  <span className="esi-vault-oh__dot esi-vault-oh__dot--seal" aria-hidden />
                  <div>
                    <strong>{shortHandle(selectedRow.created_by)}</strong> sealed toward{" "}
                    <code>{selectedRow.target_branch || "main"}</code> from{" "}
                    <code>{selectedRow.source_branch || "lane"}</code>
                  </div>
                </li>
              </ul>
              <Link
                href={`/projects/${projectId}?tab=chronicle&view=seals`}
                className="esi-vault-desk__chip"
              >
                Open Seals stage
              </Link>
            </div>
          ) : null}

          {detailTab === "checks" ? (
            <div className="esi-vault-oh__pane">
              {checks.length ? (
                <ul className="esi-vault-checks">
                  {checks.map((c) => (
                    <li key={c.check_name} className={`esi-vault-checks__row is-${c.status}`}>
                      <span className="esi-vault-checks__name">{checkNameLabel(c.check_name)}</span>
                      <span className="esi-vault-checks__status">{c.status}</span>
                      <span className="esi-vault-checks__summary">{c.summary}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="esi-vault-hub__lede">No checks yet for this OH.</p>
              )}
            </div>
          ) : null}

          {detailTab === "reviews" ? (
            <div className="esi-vault-oh__pane">
              <ul className="esi-vault-oh__timeline">
                <li className="esi-vault-oh__event">
                  <span className="esi-vault-oh__dot" aria-hidden />
                  <div>
                    <strong>{shortHandle(selectedRow.created_by)}</strong> opened this OH{" "}
                    {relativeAgo(selectedRow.created_at)}
                  </div>
                </li>
                {reviews.map((rv, i) => (
                  <li key={rv.id || `rv-${i}`} className="esi-vault-oh__event">
                    <span className="esi-vault-oh__dot esi-vault-oh__dot--review" aria-hidden />
                    <div>
                      <strong>{shortHandle(rv.reviewer_user_id)}</strong>{" "}
                      {rv.decision === "approved"
                        ? "approved"
                        : rv.decision === "changes_requested"
                          ? "requested changes"
                          : "reviewed"}{" "}
                      {relativeAgo(rv.created_at)}
                      {rv.body ? <p className="esi-vault-hub__lede">{rv.body}</p> : null}
                    </div>
                  </li>
                ))}
                {comments.map((c) => (
                  <li key={c.id} className="esi-vault-oh__event">
                    <span className="esi-vault-oh__dot esi-vault-oh__dot--crit" aria-hidden />
                    <div>
                      <strong>{shortHandle(c.author_user_id)}</strong> critiqued{" "}
                      {relativeAgo(c.created_at)}
                      <p className="esi-vault-hub__lede">{c.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="esi-vault-desk__hint">{THREAD_LINE_COPY}</p>
              {canReviewPr(r) || canOpenPr(r) ? (
                <>
                  <textarea
                    className="esi-vault-hub__input"
                    rows={3}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Add a crit on Thread Line"
                  />
                  <Button variant="secondary" type="button" onClick={() => void comment(selectedRow.id)}>
                    Post crit
                  </Button>
                </>
              ) : null}
              {canMergePr(r) ? (
                <Button type="button" onClick={() => void merge(selectedRow.id)}>
                  Fold to main
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      {msg ? <p className="esi-vault-hub__lede">{msg}</p> : null}
    </section>
  );
}
