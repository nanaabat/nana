"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { canMergePr, canOpenPr, canReviewPr, type ProjectRole } from "@/lib/projects/vault-membership";
import { foldButtonCopy, parsePinupBranch } from "@/lib/projects/pinup";
import { reviewListLine, reviewMergeCopy, reviewStatusLabel } from "@/lib/projects/vault-reviews";
import { THREAD_LINE_COPY, vaultLineHref } from "@/lib/projects/line";
import { OFFICE_HOURS_TAB_COPY, checkNameLabel, isOpenPinupStatus } from "@/lib/projects/vault-process";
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

type CommentRow = { id: string; body: string; created_at: string; author_user_id?: string };
type CheckRow = { check_name: string; status: string; severity: string; summary: string };

type Props = {
  projectId: string;
  role: ProjectRole | string;
  initialPinupId?: string | null;
};

function sheetKeyFromBranch(branch: string | null | undefined): string {
  const parsed = parsePinupBranch(branch);
  return parsed?.sheet_key || String(branch || "").trim() || "sheet";
}

export function VaultReviewsPanel({ projectId, role, initialPinupId }: Props) {
  const r = role as ProjectRole;
  const [items, setItems] = useState<PrRow[]>([]);
  const [selected, setSelected] = useState<string | null>(initialPinupId || null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/pull-requests`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as { pull_requests?: PrRow[]; error?: string; reviews_enabled?: boolean };
    if (!res.ok) {
      setError(json.error || "Could not load Office Hours.");
      return;
    }
    setItems(
      (Array.isArray(json.pull_requests) ? json.pull_requests : []).filter((p) =>
        isOpenPinupStatus(p.status)
      )
    );
    setError(json.reviews_enabled === false ? "Office Hours are not in your feature ring yet." : null);
  }, [projectId]);

  const openDetail = useCallback(async (id: string) => {
    setSelected(id);
    const res = await fetch(`/api/projects/${projectId}/pull-requests/${id}`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      comments?: CommentRow[];
      checks?: CheckRow[];
      error?: string;
    };
    setComments(Array.isArray(json.comments) ? json.comments : []);
    setChecks(Array.isArray(json.checks) ? json.checks : []);
  }, [projectId]);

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
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setMsg(json.error || "Could not start Office Hours.");
      return;
    }
    setTitle("");
    setSource("");
    await load();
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
    }
    await load();
  }

  const selectedRow = items.find((p) => p.id === selected) || null;
  const mergeHint = reviewMergeCopy(selectedRow?.source_branch || selectedRow?.title || "");
  const humanCheck = checks.find((c) => c.check_name === "format_capability_gate" && c.status === "fail");

  return (
    <section className="esi-vault-desk__card esi-vault-hub__panel">
      <div className="esi-vault-desk__card-head">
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
            Vault Line
          </Link>
        </div>
      </div>
      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}
      {canOpenPr(r) ? (
        <div className="esi-vault-pinups__detail">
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
            placeholder="Lane onto main (sheet:file.3dm:lane)"
          />
          <Button type="button" onClick={() => void openReview()}>
            Start Office Hours
          </Button>
        </div>
      ) : (
        <p className="esi-vault-hub__lede">Your role cannot open Office Hours.</p>
      )}
      {items.length === 0 ? <p className="esi-vault-hub__lede">None open. Folded boards are on Pinup.</p> : null}
      <ul className="esi-vault-pinups">
        {items.map((p) => {
          const foldBtn = foldButtonCopy(sheetKeyFromBranch(p.source_branch));
          return (
          <li key={p.id} className="esi-vault-pinups__row">
            <div className="esi-vault-pinups__fold">
              <button type="button" className="esi-vault-pinups__pick" onClick={() => void openDetail(p.id)}>
                {reviewListLine(p)}
              </button>
              {canMergePr(r) ? (
                <Button type="button" onClick={() => void merge(p.id)}>
                  {foldBtn.primary}
                </Button>
              ) : null}
            </div>
            {selected === p.id ? (
              <div className="esi-vault-pinups__detail">
                <p className="esi-vault-hub__meta">{reviewStatusLabel(p.status)}</p>
                {p.description ? <p className="esi-vault-hub__lede">{p.description}</p> : null}
                {humanCheck || mergeHint.human_required ? (
                  <p className="esi-vault-hub__warn">{mergeHint.message}</p>
                ) : (
                  <p className="esi-vault-hub__lede">{mergeHint.message}</p>
                )}
                {checks.length ? (
                  <>
                    <p className="esi-vault-desk__kicker">Checks</p>
                    <ul className="esi-vault-checks">
                      {checks.map((c) => (
                        <li key={c.check_name} className={`esi-vault-checks__row is-${c.status}`}>
                          <span className="esi-vault-checks__name">{checkNameLabel(c.check_name)}</span>
                          <span className="esi-vault-checks__status">{c.status}</span>
                          <span className="esi-vault-checks__summary">{c.summary}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
                <p className="esi-vault-desk__kicker">Thread Line</p>
                <p className="esi-vault-desk__hint">{THREAD_LINE_COPY}</p>
                {comments.length ? (
                  <ul className="esi-vault-critiques esi-vault-line__thread">
                    {comments.map((c) => (
                      <li key={c.id} className="esi-vault-line__thread-item">
                        <span className="esi-vault-line__thread-meta">
                          {c.created_at ? new Date(c.created_at).toLocaleString() : ""}
                        </span>
                        <p className="esi-vault-hub__lede">{c.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="esi-vault-hub__lede">No critiques on this Thread Line yet.</p>
                )}
                {canReviewPr(r) || canOpenPr(r) ? (
                  <>
                    <textarea
                      className="esi-vault-hub__input"
                      rows={3}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Add to Thread Line"
                    />
                    <Button variant="secondary" type="button" onClick={() => void comment(p.id)}>
                      Post on Thread Line
                    </Button>
                  </>
                ) : null}
                {canMergePr(r) ? (
                  <>
                    <Button type="button" onClick={() => void merge(p.id)}>
                      {foldBtn.primary}
                    </Button>
                    <p className="esi-vault-desk__hint">{foldBtn.secondary}</p>
                  </>
                ) : null}
              </div>
            ) : null}
          </li>
          );
        })}
      </ul>
      {msg ? <p className="esi-vault-hub__lede">{msg}</p> : null}
    </section>
  );
}
