"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Tab = "photos" | "posts" | "vaults" | "people";

type PostItem = {
  id: string;
  caption?: string | null;
  coverUrl?: string | null;
};

type VaultItem = {
  id: string;
  title?: string | null;
  slug?: string | null;
};

type PersonItem = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  /** Insert text / share payload into the Line draft and optionally auto-send. */
  onPick: (payload: { body: string; autoSend?: boolean }) => void;
  viewerHandle?: string | null;
  /** Which tab to show when the sheet opens. */
  initialTab?: Tab;
};

export function Ii1LineAttachSheet({
  open,
  onClose,
  onPick,
  viewerHandle,
  initialTab = "photos",
}: Props) {
  const [tab, setTab] = useState<Tab>("photos");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [vaults, setVaults] = useState<VaultItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [peopleQ, setPeopleQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const momentsRes = await fetch("/api/moments", { credentials: "include", cache: "no-store" });
      const momentsData = await momentsRes.json().catch(() => ({}));
      if (!momentsRes.ok) throw new Error(apiErrorMessage(momentsData, "Could not load posts"));
      const moments = (momentsData as { moments?: Array<Record<string, unknown>> }).moments ?? [];
      setPosts(
        moments.slice(0, 48).map((m) => ({
          id: String(m.id),
          caption: typeof m.caption === "string" ? m.caption : null,
          coverUrl:
            typeof m.mediaUrl === "string"
              ? m.mediaUrl
              : typeof m.media_url === "string"
                ? m.media_url
                : typeof m.cover_url === "string"
                  ? m.cover_url
                  : null,
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load posts");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadVaults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const projectsRes = await fetch("/api/projects", { credentials: "include", cache: "no-store" });
      const projectsData = await projectsRes.json().catch(() => ([]));
      if (!projectsRes.ok) {
        throw new Error(apiErrorMessage(projectsData, "Could not load vaults"));
      }
      const projects = Array.isArray(projectsData)
        ? projectsData
        : ((projectsData as { projects?: Array<Record<string, unknown>> }).projects ?? []);
      setVaults(
        projects.slice(0, 40).map((p) => ({
          id: String(p.id),
          title: typeof p.title === "string" ? p.title : typeof p.name === "string" ? p.name : null,
          slug: typeof p.slug === "string" ? p.slug : null,
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load vaults");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    if (tab === "posts") void loadPosts();
    if (tab === "vaults") void loadVaults();
  }, [open, tab, loadPosts, loadVaults]);

  useEffect(() => {
    if (!open || tab !== "people") return;
    const q = peopleQ.trim();
    let cancelled = false;
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/explore/users/search?q=${encodeURIComponent(q || "a")}`,
            { credentials: "include" },
          );
          const data = await res.json().catch(() => ({}));
          if (cancelled) return;
          const users =
            (data as { users?: Array<{ handle: string; displayName?: string; avatarUrl?: string | null }> })
              .users ?? [];
          setPeople(
            users.map((u) => ({
              handle: u.handle,
              displayName: u.displayName || u.handle,
              avatarUrl: u.avatarUrl,
            })),
          );
        } catch {
          if (!cancelled) setPeople([]);
        }
      })();
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, tab, peopleQ]);

  if (!open) return null;

  async function onPhotoFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pick an image for now");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ii1/line-media", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not upload image"));
      const url = (data as { url?: string }).url;
      if (!url) throw new Error("Upload returned no URL");
      onPick({ body: url, autoSend: true });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload image");
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="ii1-line-attach" role="dialog" aria-modal="true" aria-label="Attach to Line">
      <button type="button" className="ii1-line-attach__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-line-attach__panel">
        <header className="ii1-line-attach__head">
          <h2>Share</h2>
          <button type="button" className="ii1-line-attach__close" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="ii1-line-attach__tabs" role="tablist">
          {(
            [
              ["photos", "Photos"],
              ["posts", "Posts"],
              ["vaults", "Vaults"],
              ["people", "People"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`ii1-line-attach__tab${tab === id ? " is-on" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {error ? (
          <p className="ii1-line-attach__error" role="alert">
            {error}
          </p>
        ) : null}
        {loading ? <p className="ii1-line-attach__hint">Loading…</p> : null}

        {tab === "photos" ? (
          <div className="ii1-line-attach__photos">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => void onPhotoFiles(e.target.files)}
            />
            <button
              type="button"
              className="ii1-line-attach__photo-btn"
              onClick={() => fileRef.current?.click()}
              disabled={loading}
            >
              Choose image
            </button>
            <p className="ii1-line-attach__hint">Images only for now. Ships as a Line in this chat.</p>
          </div>
        ) : null}

        {tab === "posts" ? (
          <ul className="ii1-line-attach__grid">
            {posts.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="ii1-line-attach__tile"
                  onClick={() => {
                    const caption = (p.caption || "Shared a post").slice(0, 200);
                    onPick({
                      body: `${caption}\n/m/${p.id}`,
                      autoSend: true,
                    });
                    onClose();
                  }}
                >
                  {p.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.coverUrl} alt="" />
                  ) : (
                    <span>Post</span>
                  )}
                </button>
              </li>
            ))}
            {!loading && posts.length === 0 ? (
              <li className="ii1-line-attach__hint">No posts on your profile yet.</li>
            ) : null}
          </ul>
        ) : null}

        {tab === "vaults" ? (
          <ul className="ii1-line-attach__list">
            {vaults.map((v) => {
              const href =
                viewerHandle && v.slug
                  ? `/u/${encodeURIComponent(viewerHandle)}/${encodeURIComponent(v.slug)}`
                  : `/projects/${encodeURIComponent(v.id)}?tab=chronicle`;
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    className="ii1-line-attach__row"
                    onClick={() => {
                      onPick({
                        body: `${v.title || "Vault"}\n${href}`,
                        autoSend: true,
                      });
                      onClose();
                    }}
                  >
                    <strong>{v.title || "Vault"}</strong>
                    <span>{href}</span>
                  </button>
                </li>
              );
            })}
            {!loading && vaults.length === 0 ? (
              <li className="ii1-line-attach__hint">No vaults found.</li>
            ) : null}
          </ul>
        ) : null}

        {tab === "people" ? (
          <div className="ii1-line-attach__people">
            <input
              type="search"
              className="ii1-line-attach__search"
              placeholder="Search @handle"
              value={peopleQ}
              onChange={(e) => setPeopleQ(e.target.value)}
              aria-label="Search people"
            />
            <ul className="ii1-line-attach__list">
              {people.map((p) => {
                const src = sanitizeAvatarUrl(p.avatarUrl);
                return (
                  <li key={p.handle}>
                    <button
                      type="button"
                      className="ii1-line-attach__row ii1-line-attach__row--person"
                      onClick={() => {
                        onPick({ body: `@${p.handle} ` });
                        onClose();
                      }}
                    >
                      <span className="ii1-msgs__avatar" aria-hidden>
                        {src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={src} alt="" />
                        ) : (
                          <span>{p.displayName.slice(0, 1).toUpperCase()}</span>
                        )}
                      </span>
                      <span>
                        <strong>{p.displayName}</strong>
                        <span>@{p.handle}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
