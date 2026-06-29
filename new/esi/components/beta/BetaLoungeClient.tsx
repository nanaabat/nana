"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BETA_LOUNGE_KIND_HINTS,
  BETA_LOUNGE_KIND_LABELS,
  BETA_LOUNGE_KINDS,
  type BetaLoungeKind,
} from "@/lib/beta/lounge-kinds";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

type LoungeTab = "community" | "report" | "book" | "kit";

type Thread = {
  id: string;
  author_name: string;
  author_email: string;
  kind: BetaLoungeKind;
  title: string;
  body: string;
  status: "open" | "resolved";
  reply_count: number;
  created_at: string;
  updated_at: string;
};

type Reply = {
  id: string;
  author_name: string;
  body: string;
  is_staff: boolean;
  created_at: string;
};

type OfficeBooking = {
  id: string;
  starts_at: string;
  ends_at: string;
  host_email: string;
};

type Slot = {
  startsAt: string;
  endsAt: string;
  hostEmail: string;
  hostName: string;
};

type Props = {
  userEmail: string;
  isStaff: boolean;
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatSlot(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

const KIT_LINKS = [
  { href: "/studio", label: "Time machine", note: "Chronicle & pair desktop" },
  { href: "/projects", label: "Vaults", note: "Link a repo and commit states" },
  { href: "/activity", label: "Pulse", note: "Your design rhythm" },
  { href: "/billing", label: "Plan & invite", note: "Subscription and beta code" },
  { href: "/download/desktop", label: "Desktop app", note: "Pair with the web studio" },
  { href: "/changelog", label: "Changelog", note: "What's new on the timeline" },
  { href: "/docs/get-started/quickstart", label: "Docs", note: "Quickstart guide" },
] as const;

export function BetaLoungeClient({ userEmail, isStaff }: Props) {
  const [tab, setTab] = useState<LoungeTab>("community");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [filterKind, setFilterKind] = useState<BetaLoungeKind | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [selectedThread, setSelectedThread] = useState<Thread | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);

  const [reportKind, setReportKind] = useState<BetaLoungeKind>("bug");
  const [reportTitle, setReportTitle] = useState("");
  const [reportBody, setReportBody] = useState("");
  const [reportSent, setReportSent] = useState<string | null>(null);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [bookings, setBookings] = useState<OfficeBooking[]>([]);
  const [activeBooking, setActiveBooking] = useState<OfficeBooking | null>(null);
  const [bookingSlot, setBookingSlot] = useState<string | null>(null);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filterKind !== "all") params.set("kind", filterKind);
      const res = await fetch(`/api/beta/lounge/threads?${params}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load community");
      setThreads(data.threads ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [filterKind]);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/beta/lounge/status", { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        setBookings(data.bookings ?? []);
        setActiveBooking(data.bookings?.[0] ?? null);
      }
    } catch {
      /* optional */
    }
  }, []);

  const loadSlots = useCallback(async () => {
    try {
      const res = await fetch("/api/beta/intro-slots");
      const data = await res.json();
      if (res.ok) setSlots(data.slots ?? []);
    } catch {
      setSlots([]);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
    void loadStatus();
  }, [loadThreads, loadStatus]);

  useEffect(() => {
    if (tab === "book") void loadSlots();
  }, [tab, loadSlots]);

  const openThread = useCallback(async (id: string) => {
    setSelectedId(id);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/beta/lounge/threads/${id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load thread");
      setSelectedThread(data.thread);
      setReplies(data.replies ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }, []);

  async function submitReply() {
    if (!selectedId || !replyText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/beta/lounge/threads/${selectedId}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Reply failed");
      setReplyText("");
      await openThread(selectedId);
      await loadThreads();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reply failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleResolved() {
    if (!selectedThread || !isStaff) return;
    setBusy(true);
    try {
      const next = selectedThread.status === "open" ? "resolved" : "open";
      const res = await fetch(`/api/beta/lounge/threads/${selectedThread.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed");
      await openThread(selectedThread.id);
      await loadThreads();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setReportSent(null);
    try {
      const res = await fetch("/api/beta/lounge/threads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: reportKind,
          title: reportTitle,
          body: reportBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not post");
      setReportSent(data.thread?.id ?? "ok");
      setReportTitle("");
      setReportBody("");
      await loadThreads();
      setTab("community");
      if (data.thread?.id) void openThread(data.thread.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Post failed");
    } finally {
      setBusy(false);
    }
  }

  async function bookSlot(startsAt: string) {
    setBookingSlot(startsAt);
    setError(null);
    try {
      const res = await fetch("/api/beta/office-book", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startsAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Booking failed");
      await loadStatus();
      await loadSlots();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed");
    } finally {
      setBookingSlot(null);
    }
  }

  async function cancelBooking() {
    if (!activeBooking) return;
    setBusy(true);
    try {
      const res = await fetch("/api/beta/office-book", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: activeBooking.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Cancel failed");
      }
      setActiveBooking(null);
      await loadStatus();
      await loadSlots();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  }

  const groupedSlots = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = formatSlot(slot.startsAt).split(",")[0] ?? "Upcoming";
      const list = map.get(key) ?? [];
      list.push(slot);
      map.set(key, list);
    }
    return map;
  }, [slots]);

  return (
    <div className="esi-beta-lounge">
      <header className="esi-beta-lounge__hero">
        <p className="esi-beta-lounge__eyebrow">Esi beta engineers</p>
        <h1 className="esi-beta-lounge__title">Beta Lounge</h1>
        <p className="esi-beta-lounge__lede">
          Tell us what&apos;s wrong, help each other, and book time with the team. Signed in as{" "}
          <strong>{userEmail}</strong>
          {isStaff ? " · Esi staff" : ""}.
        </p>
      </header>

      <nav className="esi-beta-lounge__tabs" aria-label="Beta lounge sections">
        {(
          [
            ["community", "Community"],
            ["report", "Report issue"],
            ["book", "Book help"],
            ["kit", "Beta kit"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`esi-beta-lounge__tab${tab === id ? " is-active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {error ? <p className="esi-beta-lounge__error">{error}</p> : null}

      {tab === "community" ? (
        <div className="esi-beta-lounge__grid">
          <section className="esi-beta-lounge__panel">
            <div className="esi-beta-lounge__panel-head">
              <h2>Help board</h2>
              <select
                value={filterKind}
                onChange={(e) => setFilterKind(e.target.value as BetaLoungeKind | "all")}
                aria-label="Filter by kind"
              >
                <option value="all">All topics</option>
                {BETA_LOUNGE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {BETA_LOUNGE_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            {loading ? (
              <p className="esi-beta-lounge__empty">Loading…</p>
            ) : !threads.length ? (
              <p className="esi-beta-lounge__empty">
                No posts yet — be the first to ask for help or report an issue.
              </p>
            ) : (
              <ul className="esi-beta-lounge__thread-list">
                {threads.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`esi-beta-lounge__thread${selectedId === t.id ? " is-active" : ""}`}
                      onClick={() => void openThread(t.id)}
                    >
                      <span className={`esi-beta-lounge__kind is-${t.kind}`}>
                        {BETA_LOUNGE_KIND_LABELS[t.kind]}
                      </span>
                      <span className="esi-beta-lounge__thread-title">{t.title}</span>
                      <span className="esi-beta-lounge__thread-meta">
                        {t.author_name} · {t.reply_count} replies · {formatWhen(t.updated_at)}
                        {t.status === "resolved" ? " · Resolved" : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="esi-beta-lounge__panel">
            {!selectedThread ? (
              <p className="esi-beta-lounge__empty">Select a post to read replies and join the thread.</p>
            ) : (
              <>
                <div className="esi-beta-lounge__thread-detail">
                  <span className={`esi-beta-lounge__kind is-${selectedThread.kind}`}>
                    {BETA_LOUNGE_KIND_LABELS[selectedThread.kind]}
                  </span>
                  <h2>{selectedThread.title}</h2>
                  <p className="esi-beta-lounge__thread-byline">
                    {selectedThread.author_name} · {formatWhen(selectedThread.created_at)}
                  </p>
                  <p className="esi-beta-lounge__thread-body">{selectedThread.body}</p>
                  {isStaff ? (
                    <button type="button" className="esi-beta-lounge__btn" disabled={busy} onClick={() => void toggleResolved()}>
                      Mark {selectedThread.status === "open" ? "resolved" : "open"}
                    </button>
                  ) : null}
                </div>
                <ul className="esi-beta-lounge__replies">
                  {replies.map((r) => (
                    <li key={r.id} className={r.is_staff ? "is-staff" : ""}>
                      <p className="esi-beta-lounge__reply-head">
                        <strong>{r.author_name}</strong>
                        {r.is_staff ? <span className="esi-beta-lounge__staff-badge">Esi team</span> : null}
                        <span>{formatWhen(r.created_at)}</span>
                      </p>
                      <p>{r.body}</p>
                    </li>
                  ))}
                </ul>
                {selectedThread.status === "open" ? (
                  <div className="esi-beta-lounge__reply-form">
                    <label>
                      Reply — help a fellow beta engineer or add detail
                      <textarea
                        rows={4}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="What worked for you? Screenshots paths, steps, or links help."
                      />
                    </label>
                    <button
                      type="button"
                      className="esi-beta-lounge__btn is-primary"
                      disabled={busy || !replyText.trim()}
                      onClick={() => void submitReply()}
                    >
                      Post reply
                    </button>
                  </div>
                ) : (
                  <p className="esi-beta-lounge__empty">This thread is resolved. Open a new post if you need more help.</p>
                )}
              </>
            )}
          </section>
        </div>
      ) : null}

      {tab === "report" ? (
        <section className="esi-beta-lounge__panel esi-beta-lounge__panel--wide">
          <h2>What&apos;s wrong?</h2>
          <p className="esi-beta-lounge__hint">
            Post to the community board so other beta engineers and the Esi team can help. Include what you
            tried, your browser, and whether desktop or web.
          </p>
          <form className="esi-beta-lounge__form" onSubmit={(e) => void submitReport(e)}>
            <label>
              Type
              <select value={reportKind} onChange={(e) => setReportKind(e.target.value as BetaLoungeKind)}>
                {BETA_LOUNGE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {BETA_LOUNGE_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <p className="esi-beta-lounge__hint">{BETA_LOUNGE_KIND_HINTS[reportKind]}</p>
            <label>
              Short title
              <input
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="e.g. Chronicle won't load after pairing desktop"
                required
                minLength={4}
              />
            </label>
            <label>
              Details
              <textarea
                rows={8}
                value={reportBody}
                onChange={(e) => setReportBody(e.target.value)}
                placeholder="Steps to reproduce, expected vs actual, invite code status, error messages…"
                required
                minLength={10}
              />
            </label>
            <button type="submit" className="esi-beta-lounge__btn is-primary" disabled={busy}>
              Post to community
            </button>
          </form>
          {reportSent ? (
            <p className="esi-beta-lounge__notice">Posted — the community and Esi team can respond.</p>
          ) : null}
        </section>
      ) : null}

      {tab === "book" ? (
        <section className="esi-beta-lounge__panel esi-beta-lounge__panel--wide">
          <h2>Book office hours</h2>
          <p className="esi-beta-lounge__hint">
            1:1 time with {hostDisplayName("")} for access issues, walkthroughs, or beta feedback. Same
            calendar pool as intro calls — pick an open slot.
          </p>
          {activeBooking ? (
            <div className="esi-beta-lounge__booking-card">
              <p>
                <strong>Upcoming:</strong> {formatSlot(activeBooking.starts_at)}
              </p>
              <p className="esi-beta-lounge__hint">Host: {hostDisplayName(activeBooking.host_email)}</p>
              <button type="button" className="esi-beta-lounge__btn" disabled={busy} onClick={() => void cancelBooking()}>
                Cancel booking
              </button>
            </div>
          ) : (
            <div className="esi-beta-lounge__slots">
              {slots.length === 0 ? (
                <p className="esi-beta-lounge__empty">No open slots right now — check back soon.</p>
              ) : (
                [...groupedSlots.entries()].map(([day, daySlots]) => (
                  <div key={day}>
                    <h3 className="esi-beta-lounge__slot-day">{day}</h3>
                    <div className="esi-beta-lounge__slot-row">
                      {daySlots.map((slot) => (
                        <button
                          key={slot.startsAt}
                          type="button"
                          className="esi-beta-lounge__slot"
                          disabled={bookingSlot === slot.startsAt}
                          onClick={() => void bookSlot(slot.startsAt)}
                        >
                          {new Date(slot.startsAt).toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                            timeZone: "America/New_York",
                          })}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      ) : null}

      {tab === "kit" ? (
        <section className="esi-beta-lounge__panel esi-beta-lounge__panel--wide">
          <h2>Beta kit</h2>
          <p className="esi-beta-lounge__hint">Everything active beta engineers get in the workspace.</p>
          <ul className="esi-beta-lounge__kit">
            {KIT_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>
                  <strong>{item.label}</strong>
                  <span>{item.note}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="esi-beta-lounge__hint">
            Stuck on access? Post under <button type="button" className="esi-beta-lounge__linkish" onClick={() => setTab("report")}>Report issue</button>{" "}
            or <button type="button" className="esi-beta-lounge__linkish" onClick={() => setTab("book")}>book office hours</button>.
          </p>
        </section>
      ) : null}
    </div>
  );
}
