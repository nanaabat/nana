"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadProfileState } from "@/lib/client/profile-store";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";
import type { NavUserPayload } from "@/lib/auth/nav-user";
import type { PrivateProfile, PublicProfile } from "@/types/profile";

type VaultRow = {
  id: string;
  title: string;
  visibility?: string;
  state_count?: number;
};

type ChronicleFrame = {
  stateId: string;
  label: string;
  isLatest?: boolean;
};

type ChronicleVault = {
  project: {
    id: string;
    title: string;
    visibility?: string;
    event_count?: number;
    state_count?: number;
  };
  frames: ChronicleFrame[];
};

function latestFrame(frames: ChronicleFrame[]): ChronicleFrame | null {
  if (frames.length === 0) return null;
  return frames.find((frame) => frame.isLatest) ?? frames[frames.length - 1] ?? null;
}

function YourViewProfiles() {
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [vaults, setVaults] = useState<VaultRow[]>([]);
  const [chronicles, setChronicles] = useState<ChronicleVault[]>([]);
  const [loading, setLoading] = useState(true);
  const [vaultError, setVaultError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [profileRes, meRes, projectsRes, chronicleRes] = await Promise.all([
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
          fetch("/api/me", { credentials: "include", cache: "no-store" }),
          fetch("/api/projects", { credentials: "include", cache: "no-store" }),
          fetch("/api/studio/chronicle", { credentials: "include", cache: "no-store" }),
        ]);

        let ownerHandle = "";
        if (meRes.ok) {
          const me = (await meRes.json()) as NavUserPayload;
          ownerHandle = me.ownerHandle?.trim() ?? "";
        }

        if (profileRes.ok) {
          const json = (await profileRes.json()) as ProfilePayload;
          const handle = isPlaceholderProfileHandle(json.public.handle)
            ? ownerHandle
            : json.public.handle;
          setData({
            ...json,
            public: { ...json.public, handle },
            publicUrl: json.publicUrl ?? `/u/${handle}`,
          });
        } else {
          const local = loadProfileState(ownerHandle);
          setData({
            public: local.public,
            private: local.private,
            publicUrl: local.public.handle ? `/u/${local.public.handle}` : undefined,
          });
        }

        let owned: VaultRow[] = [];
        if (projectsRes.ok) {
          const projects = (await projectsRes.json()) as VaultRow[];
          owned = Array.isArray(projects) ? projects : [];
          setVaults(owned);
        } else {
          const json = (await projectsRes.json().catch(() => ({}))) as { error?: string };
          setVaultError(json.error ?? "Could not load vaults");
        }

        if (chronicleRes.ok) {
          const json = (await chronicleRes.json()) as { vaults?: ChronicleVault[] };
          const studio = Array.isArray(json.vaults) ? json.vaults : [];
          const byId = new Map<string, ChronicleVault>();
          for (const row of studio) {
            if (row.project.visibility === "private") byId.set(row.project.id, row);
          }
          for (const vault of owned) {
            if (vault.visibility !== "private" || byId.has(vault.id)) continue;
            byId.set(vault.id, {
              project: {
                id: vault.id,
                title: vault.title,
                visibility: "private",
                state_count: vault.state_count,
                event_count: 0,
              },
              frames: [],
            });
          }
          setChronicles([...byId.values()]);
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) return <p className="esi-account-settings__row-desc">Loading your view…</p>;
  if (!data) return null;

  const pub = data.public;
  const avatarSrc = sanitizeAvatarUrl(pub.avatarUrl);
  const initial = (pub.displayName || pub.handle || "?").trim().slice(0, 1).toUpperCase();
  const publicUrl = data.publicUrl ?? (pub.handle ? `/u/${pub.handle}` : "/explore/profile");
  const ownedPrivate = vaults.filter((vault) => vault.visibility === "private");
  const privateVaults =
    ownedPrivate.length > 0
      ? ownedPrivate
      : chronicles.map((row) => ({
          id: row.project.id,
          title: row.project.title,
          visibility: "private" as const,
          state_count: row.project.state_count,
        }));
  const chronicleById = new Map(chronicles.map((row) => [row.project.id, row]));

  return (
    <section className="esi-profile-dual" aria-label="Your view">
      <p className="esi-profile-dual__sub">
        II.I is the profile visitors see. Vaurs is your studio: private vaults and private chronicle.
      </p>
      <div className="esi-profile-dual__grid">
        <article className="esi-profile-dual__card esi-profile-dual__card--ii1">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge">II.I profile</span>
            <div className="esi-profile-dual__card-links">
              <Link href={publicUrl}>Open profile</Link>
            </div>
          </header>
          <div className="esi-profile-dual__preview">
            <div className="esi-feed__avatar esi-profile-dual__avatar">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt="" className="esi-feed__avatar-img" />
              ) : (
                <span className="esi-feed__avatar-fallback">{initial}</span>
              )}
            </div>
            <div>
              <p className="esi-profile-dual__handle">@{pub.handle || "username"}</p>
              <p className="esi-profile-dual__name">{pub.displayName || pub.handle}</p>
              <p className="esi-profile-dual__line">Public posts, name, and photo.</p>
            </div>
          </div>
        </article>

        <article className="esi-profile-dual__card esi-profile-dual__card--vaurs">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge esi-profile-dual__badge--private">Vaurs profile</span>
            <div className="esi-profile-dual__card-links">
              <Link href="/projects?tab=vaurs">Open Vaurs</Link>
            </div>
          </header>
          <div className="esi-profile-dual__preview esi-profile-dual__preview--stack">
            <div className="esi-profile-dual__preview-id">
              <div className="esi-feed__avatar esi-profile-dual__avatar">
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarSrc} alt="" className="esi-feed__avatar-img" />
                ) : (
                  <span className="esi-feed__avatar-fallback">{initial}</span>
                )}
              </div>
              <div>
                <p className="esi-profile-dual__name">{pub.displayName || pub.handle}&apos;s studio</p>
                <p className="esi-profile-dual__line">Private vaults and private chronicle stay here.</p>
              </div>
            </div>

            <div className="esi-profile-dual__vaults">
              <p className="esi-profile-dual__kicker">Private vault</p>
              {vaultError ? <p className="esi-profile-dual__hint">{vaultError}</p> : null}
              {privateVaults.length === 0 && !vaultError ? (
                <p className="esi-profile-dual__hint">
                  No private vault yet.{" "}
                  <Link href="/projects/new">Create one</Link>
                </p>
              ) : (
                privateVaults.slice(0, 4).map((vault) => {
                  const chronicle = chronicleById.get(vault.id);
                  const tip = chronicle ? latestFrame(chronicle.frames) : null;
                  const steps =
                    chronicle?.project.event_count ||
                    chronicle?.frames.length ||
                    chronicle?.project.state_count ||
                    vault.state_count ||
                    0;
                  return (
                    <div key={vault.id} className="esi-profile-dual__vault">
                      <p className="esi-profile-dual__vault-title">{vault.title}</p>
                      <p className="esi-profile-dual__line">
                        {steps > 0 ? `${steps} ${steps === 1 ? "step" : "steps"}` : "No chronicle steps yet"}
                        {tip?.label ? ` · ${tip.label}` : ""}
                      </p>
                      <div className="esi-profile-dual__vault-links">
                        <Link href={`/projects/${vault.id}`}>Open vault</Link>
                        <Link href={`/projects/${vault.id}?tab=chronicle`}>
                          Private chronicle
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

type ProfilePayload = {
  public: PublicProfile;
  private: PrivateProfile;
  publicUrl?: string;
};

export function ProfileDualPreview({ variant = "portfolio" }: { variant?: "portfolio" | "your-view" }) {
  if (variant === "your-view") return <YourViewProfiles />;
  return <PortfolioDualPreview />;
}

function PortfolioDualPreview() {
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [profileRes, meRes] = await Promise.all([
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
          fetch("/api/me", { credentials: "include", cache: "no-store" }),
        ]);

        let ownerHandle = "";
        if (meRes.ok) {
          const me = (await meRes.json()) as NavUserPayload;
          ownerHandle = me.ownerHandle?.trim() ?? "";
        }

        if (profileRes.ok) {
          const json = (await profileRes.json()) as ProfilePayload;
          const handle = isPlaceholderProfileHandle(json.public.handle)
            ? ownerHandle
            : json.public.handle;
          setData({
            ...json,
            public: { ...json.public, handle },
            publicUrl: json.publicUrl ?? `/u/${handle}`,
          });
        } else {
          const local = loadProfileState(ownerHandle);
          setData({
            public: local.public,
            private: local.private,
            publicUrl: local.public.handle ? `/u/${local.public.handle}` : undefined,
          });
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return null;
  if (!data) return null;

  const { public: pub, private: priv } = data;
  const publicUrl = data.publicUrl ?? `/u/${pub.handle}`;
  const atUrl = publicUrl.replace("/u/", "/@");
  const initials = pub.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="esi-profile-dual" aria-labelledby="profile-dual-heading">
      <div className="esi-profile-dual__head">
        <div>
          <h3 id="profile-dual-heading" className="esi-profile-dual__title">
            Your two profiles
          </h3>
          <p className="esi-profile-dual__sub">
            Public is what visitors see on your portfolio page. Private is your studio: vaults, notes, and
            behind-the-scenes moments.
          </p>
        </div>
      </div>

      <div className="esi-profile-dual__grid">
        <article className="esi-profile-dual__card esi-profile-dual__card--public">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge">Public</span>
            <div className="esi-profile-dual__card-links">
              <Link href="/dashboard">Open feed</Link>
              <Link href={publicUrl} target="_blank" rel="noopener noreferrer">
                Visitor page
              </Link>
              <Link href={atUrl} target="_blank" rel="noopener noreferrer">
                @{pub.handle}
              </Link>
            </div>
          </header>

          <div className="esi-profile-dual__preview">
            <div className="esi-feed__avatar esi-profile-dual__avatar">
              {pub.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pub.avatarUrl} alt="" className="esi-feed__avatar-img" />
              ) : (
                <span className="esi-feed__avatar-fallback">{initials}</span>
              )}
            </div>
            <div>
              <p className="esi-profile-dual__handle">@{pub.handle}</p>
              <p className="esi-profile-dual__name">{pub.displayName}</p>
              <p className="esi-profile-dual__line">{pub.tagline}</p>
              <p className="esi-profile-dual__bio">{pub.bio}</p>
            </div>
          </div>
        </article>

        <article className="esi-profile-dual__card esi-profile-dual__card--private">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge esi-profile-dual__badge--private">Private</span>
            <div className="esi-profile-dual__card-links">
              <Link href="/studio">Open studio</Link>
              <Link href="/account/profile">Edit note</Link>
            </div>
          </header>

          <div className="esi-profile-dual__preview">
            <div className="esi-profile-dual__lock" aria-hidden>
              ◆
            </div>
            <div>
              <p className="esi-profile-dual__name">{pub.displayName}&apos;s studio</p>
              <p className="esi-profile-dual__line">{priv.studioNote}</p>
              <p className="esi-profile-dual__meta">
                New vaults default to{" "}
                <span>{priv.defaultVaultVisibility}</span>
              </p>
              <p className="esi-profile-dual__hint">
                Private moments, WIP shots, and vault machinery never appear on the public page unless you post
                them to the feed.
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
