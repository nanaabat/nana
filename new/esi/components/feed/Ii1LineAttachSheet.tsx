"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ii1CameraCapture } from "@/components/feed/Ii1CameraCapture";
import { apiErrorMessage } from "@/lib/api/client-error";
import {
  II1_LINE_ATTACH_MAX_ITEMS,
  II1_LINE_ATTACH_MAX_VIDEO_SECONDS,
  inferLineAttachKind,
  lineAttachHint,
  lineAttachImageAcceptAttr,
  lineAttachVideoAcceptAttr,
  validateLineAttachFile,
  type Ii1LineAttachItem,
} from "@/lib/ii1/line-attach-media";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";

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
  /** Insert text / media into the Line draft (media preferred over raw URL body). */
  onPick: (payload: {
    body?: string;
    media?: Ii1LineAttachItem[];
    autoSend?: boolean;
  }) => void;
  viewerHandle?: string | null;
  /** Which tab to show when the sheet opens. */
  initialTab?: Tab;
  /** How many more media slots the composer still has. */
  remainingSlots?: number;
  /** Already attached items (for video/count validation). */
  currentMedia?: Ii1LineAttachItem[];
  /** Sheet title (Chains: "Add to chain"). */
  title?: string;
};

export function Ii1LineAttachSheet({
  open,
  onClose,
  onPick,
  viewerHandle,
  initialTab = "photos",
  remainingSlots = II1_LINE_ATTACH_MAX_ITEMS,
  currentMedia = [],
  title = "Share",
}: Props) {
  const [tab, setTab] = useState<Tab>("photos");
  const [postsLoading, setPostsLoading] = useState(false);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [vaults, setVaults] = useState<VaultItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [peopleQ, setPeopleQ] = useState("");
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const postsLoadedRef = useRef(false);
  const vaultsLoadedRef = useRef(false);
  const slotsLeft = Math.max(0, remainingSlots);

  const loadPosts = useCallback(async () => {
    setPostsLoading(true);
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
      postsLoadedRef.current = true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load posts");
    } finally {
      setPostsLoading(false);
    }
  }, []);

  const loadVaults = useCallback(async () => {
    setVaultsLoading(true);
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
      vaultsLoadedRef.current = true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load vaults");
    } finally {
      setVaultsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    return lockBodyScroll();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setCameraOpen(false);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    if (tab === "posts" && !postsLoadedRef.current) void loadPosts();
    if (tab === "vaults" && !vaultsLoadedRef.current) void loadVaults();
  }, [open, tab, loadPosts, loadVaults]);

  useEffect(() => {
    if (!open || tab !== "people") return;
    const q = peopleQ.trim();
    let cancelled = false;
    const t = window.setTimeout(() => {
      void (async () => {
        setPeopleLoading(true);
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
        } finally {
          if (!cancelled) setPeopleLoading(false);
        }
      })();
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, tab, peopleQ]);

  const uploadMediaFile = useCallback(
    async (file: File, already: Ii1LineAttachItem[]) => {
      const check = validateLineAttachFile(file, already);
      if (!check.ok) {
        return { ok: false as const, message: check.message };
      }
      if (file.type.startsWith("video/") && typeof document !== "undefined") {
        const preview = URL.createObjectURL(file);
        try {
          const duration = await new Promise<number>((resolve, reject) => {
            const v = document.createElement("video");
            v.preload = "metadata";
            v.onloadedmetadata = () => {
              resolve(Number.isFinite(v.duration) ? v.duration : 0);
              v.src = "";
            };
            v.onerror = () => reject(new Error("Could not read video"));
            v.src = preview;
          });
          if (duration > II1_LINE_ATTACH_MAX_VIDEO_SECONDS + 0.5) {
            URL.revokeObjectURL(preview);
            return {
              ok: false as const,
              message: `Video must be ${II1_LINE_ATTACH_MAX_VIDEO_SECONDS}s or shorter`,
            };
          }
        } catch {
          /* duration optional; size still enforced */
        }
        URL.revokeObjectURL(preview);
      }

      const localPreview = URL.createObjectURL(file);
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/ii1/line-media", {
          method: "POST",
          credentials: "include",
          body: form,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not upload media"));
        const url = (data as { url?: string }).url;
        if (!url) throw new Error("Upload returned no URL");
        const kind =
          (data as { kind?: string }).kind === "video"
            ? "video"
            : inferLineAttachKind(url, file.type);
        return {
          ok: true as const,
          item: { url, kind, previewUrl: localPreview } satisfies Ii1LineAttachItem,
        };
      } catch (e) {
        URL.revokeObjectURL(localPreview);
        return {
          ok: false as const,
          message: e instanceof Error ? e.message : "Could not upload media",
        };
      }
    },
    [],
  );

  async function onLibraryFiles(files: FileList | null) {
    if (!files?.length) return;
    if (slotsLeft <= 0) {
      setError(`Up to ${II1_LINE_ATTACH_MAX_ITEMS} media per Line`);
      return;
    }
    const list = Array.from(files).slice(0, slotsLeft);
    const picked: Ii1LineAttachItem[] = [];
    const base = [...currentMedia];
    const failures: string[] = [];
    setUploading(true);
    setError(null);
    setUploadProgress(`Uploading 0 of ${list.length}…`);
    try {
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i];
        if (!file) continue;
        setUploadProgress(`Uploading ${i + 1} of ${list.length}…`);
        const result = await uploadMediaFile(file, [...base, ...picked]);
        if (result.ok) picked.push(result.item);
        else failures.push(result.message);
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
      if (libraryRef.current) libraryRef.current.value = "";
      if (videoRef.current) videoRef.current.value = "";
    }
    if (picked.length) {
      onPick({ media: picked });
      onClose();
    } else if (failures[0]) {
      setError(failures[0]);
    }
  }

  if (!open) return null;

  const sheet = (
    <>
      <div className="ii1-line-attach" role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="ii1-line-attach__backdrop" aria-label="Close" onClick={onClose} />
        <div className="ii1-line-attach__panel">
          <div className="ii1-line-attach__grab" aria-hidden />

          <header className="ii1-line-attach__head">
            <h2>{title}</h2>
            <button type="button" className="ii1-line-attach__close" onClick={onClose}>
              Close
            </button>
          </header>

          <div className="ii1-line-attach__tabs" role="tablist" aria-label="Attach source">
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

          <div className="ii1-line-attach__body">
            {error ? (
              <p className="ii1-line-attach__error" role="alert">
                {error}
              </p>
            ) : null}

            {tab === "photos" ? (
              <div className="ii1-line-attach__photos">
                {/* image/* alone enables multi-select on iOS; mixed image+video often does not */}
                <input
                  ref={libraryRef}
                  type="file"
                  accept={lineAttachImageAcceptAttr()}
                  multiple
                  className="sr-only"
                  onChange={(e) => void onLibraryFiles(e.target.files)}
                />
                <input
                  ref={videoRef}
                  type="file"
                  accept={lineAttachVideoAcceptAttr()}
                  className="sr-only"
                  onChange={(e) => void onLibraryFiles(e.target.files)}
                />
                <div className="ii1-line-attach__photo-grid">
                  <button
                    type="button"
                    className="ii1-line-attach__photo-tile ii1-line-attach__photo-tile--library"
                    onClick={() => libraryRef.current?.click()}
                    disabled={uploading || slotsLeft <= 0}
                  >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
                      <circle cx="8.5" cy="10" r="1.3" fill="currentColor" />
                      <path
                        d="M4 16.5 8.5 12l3 2.5L15.5 10 20 15.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Library</span>
                  </button>
                  <button
                    type="button"
                    className="ii1-line-attach__photo-tile ii1-line-attach__photo-tile--camera"
                    onClick={() => setCameraOpen(true)}
                    disabled={uploading || slotsLeft <= 0}
                  >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <path
                        d="M4.5 8.5h3.2l1.3-2h6l1.3 2H19.5v10H4.5v-10Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                    <span>Take photo</span>
                  </button>
                  <button
                    type="button"
                    className="ii1-line-attach__photo-tile"
                    onClick={() => videoRef.current?.click()}
                    disabled={uploading || slotsLeft <= 0}
                  >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <rect x="3" y="6" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M17 10.5 21 8v8l-4-2.5v-3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    </svg>
                    <span>Video</span>
                  </button>
                </div>
                {uploading ? (
                  <p className="ii1-line-attach__hint" role="status">
                    {uploadProgress || "Uploading…"}
                  </p>
                ) : (
                  <p className="ii1-line-attach__hint">{lineAttachHint(slotsLeft)}</p>
                )}
              </div>
            ) : null}

            {tab === "posts" ? (
              <>
                {postsLoading ? (
                  <p className="ii1-line-attach__hint" role="status">
                    Loading posts…
                  </p>
                ) : null}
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
                  {!postsLoading && posts.length === 0 ? (
                    <li className="ii1-line-attach__hint">No posts on your profile yet.</li>
                  ) : null}
                </ul>
              </>
            ) : null}

            {tab === "vaults" ? (
              <>
                {vaultsLoading ? (
                  <p className="ii1-line-attach__hint" role="status">
                    Loading vaults…
                  </p>
                ) : null}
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
                  {!vaultsLoading && vaults.length === 0 ? (
                    <li className="ii1-line-attach__hint">No vaults found.</li>
                  ) : null}
                </ul>
              </>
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
                {peopleLoading ? (
                  <p className="ii1-line-attach__hint" role="status">
                    Searching…
                  </p>
                ) : null}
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
                  {!peopleLoading && people.length === 0 ? (
                    <li className="ii1-line-attach__hint">No people found.</li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <Ii1CameraCapture
        open={cameraOpen}
        mode="photo"
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          setCameraOpen(false);
          void (async () => {
            setUploading(true);
            setError(null);
            try {
              const result = await uploadMediaFile(file, currentMedia);
              if (result.ok) {
                onPick({ media: [result.item] });
                onClose();
              } else {
                setError(result.message);
              }
            } finally {
              setUploading(false);
            }
          })();
        }}
      />
    </>
  );

  if (typeof document === "undefined") return sheet;
  return createPortal(sheet, document.body);
}
