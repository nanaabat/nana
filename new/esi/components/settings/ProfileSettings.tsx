"use client";

import { useEffect, useState } from "react";
import type { PrivateProfile, PublicProfile } from "@/types/profile";

export function ProfileSettings() {
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<PrivateProfile | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          public: PublicProfile;
          private: PrivateProfile;
          publicUrl?: string;
        };
        setPublicProfile(json.public);
        setPrivateProfile(json.private);
        setPublicUrl(json.publicUrl ?? null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading || !publicProfile || !privateProfile) {
    return <p className="esi-account-settings__row-desc">Loading profile…</p>;
  }

  function flashSaved() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  async function patchProfile(body: Record<string, unknown>) {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        public: PublicProfile;
        private: PrivateProfile;
        publicUrl?: string;
      };
      setPublicProfile(json.public);
      setPrivateProfile(json.private);
      setPublicUrl(json.publicUrl ?? null);
      flashSaved();
    }
  }

  async function saveAvatar(file: File | null) {
    if (!file) return;
    try {
      const { uploadIi1ProcessMedia } = await import("@/lib/media/ii1-s3-upload-client");
      const { sanitizeAvatarUrl } = await import("@/lib/profile/avatar-url");
      const uploaded = await uploadIi1ProcessMedia(file);
      if (uploaded.mode !== "ref") {
        throw new Error("Upload unavailable");
      }
      const avatarUrl = sanitizeAvatarUrl(uploaded.mediaRef) || uploaded.mediaRef;
      setPublicProfile((prev) => (prev ? { ...prev, avatarUrl } : prev));
      await patchProfile({ avatarUrl });
    } catch {
      /* keep previous avatar */
    }
  }

  return (
    <div className="esi-account-settings__stack">
      {saved ? <p className="esi-account-settings__saved">Saved</p> : null}

      <div className="esi-account-settings__group">
        <p className="esi-account-settings__group-label">Public profile</p>
        <div className="esi-account-settings__group-card">
          {publicUrl ? (
            <div className="esi-account-settings__row">
              <div className="esi-account-settings__row-text">
                <p className="esi-account-settings__row-title">Public page</p>
                <p className="esi-account-settings__row-desc">
                  <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                    {publicUrl}
                  </a>
                  {" · "}
                  <a
                    href={publicUrl.replace("/u/", "/@")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    @{publicProfile.handle}
                  </a>
                </p>
              </div>
            </div>
          ) : null}
          <label className="esi-account-settings__row esi-account-settings__row--field">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Handle</span>
            </span>
            <input
              className="esi-account-settings__input"
              value={publicProfile.handle}
              onChange={(e) => setPublicProfile({ ...publicProfile, handle: e.target.value })}
              onBlur={() => patchProfile({ handle: publicProfile.handle })}
            />
          </label>
          <label className="esi-account-settings__row esi-account-settings__row--field">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Display name</span>
            </span>
            <input
              className="esi-account-settings__input"
              value={publicProfile.displayName}
              onChange={(e) => setPublicProfile({ ...publicProfile, displayName: e.target.value })}
              onBlur={() => patchProfile({ displayName: publicProfile.displayName })}
            />
          </label>
          <label className="esi-account-settings__row esi-account-settings__row--field">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Tagline</span>
            </span>
            <input
              className="esi-account-settings__input"
              value={publicProfile.tagline}
              onChange={(e) => setPublicProfile({ ...publicProfile, tagline: e.target.value })}
              onBlur={() => patchProfile({ tagline: publicProfile.tagline })}
            />
          </label>
          <label className="esi-account-settings__row esi-account-settings__row--stack">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Bio</span>
              <span className="esi-account-settings__row-desc">Shown on your feed and portfolio page.</span>
            </span>
            <textarea
              className="esi-account-settings__textarea"
              rows={3}
              value={publicProfile.bio}
              onChange={(e) => setPublicProfile({ ...publicProfile, bio: e.target.value })}
              onBlur={() => patchProfile({ bio: publicProfile.bio })}
            />
          </label>
          <div className="esi-account-settings__row">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">Profile photo</p>
              <p className="esi-account-settings__row-desc">Used on your public portfolio and rail avatar.</p>
            </div>
            <div className="esi-account-settings__row-actions esi-account-settings__avatar-actions">
              {publicProfile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={publicProfile.avatarUrl}
                  alt=""
                  className="esi-account-settings__avatar"
                />
              ) : (
                <span className="esi-account-settings__avatar-empty">No photo</span>
              )}
              <input
                type="file"
                accept="image/*"
                className="esi-account-settings__file"
                onChange={(e) => void saveAvatar(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>
          <label className="esi-account-settings__row esi-account-settings__row--check">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Show pulse publicly</span>
              <span className="esi-account-settings__row-desc">
                Activity heatmap and streak on your public profile.
              </span>
            </span>
            <input
              type="checkbox"
              checked={privateProfile.pulsePublic}
              onChange={(e) => {
                const pulsePublic = e.target.checked;
                setPrivateProfile({ ...privateProfile, pulsePublic });
                void patchProfile({ pulsePublic });
              }}
            />
          </label>
        </div>
      </div>

      <div className="esi-account-settings__group">
        <p className="esi-account-settings__group-label">Private studio</p>
        <div className="esi-account-settings__group-card">
          <label className="esi-account-settings__row esi-account-settings__row--stack">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Studio note</span>
              <span className="esi-account-settings__row-desc">Behind-the-scenes note. Only you see this.</span>
            </span>
            <textarea
              className="esi-account-settings__textarea"
              rows={3}
              value={privateProfile.studioNote}
              onChange={(e) => setPrivateProfile({ ...privateProfile, studioNote: e.target.value })}
              onBlur={() => patchProfile({ studioNote: privateProfile.studioNote })}
            />
          </label>
          <label className="esi-account-settings__row esi-account-settings__row--field">
            <span className="esi-account-settings__row-text">
              <span className="esi-account-settings__row-title">Default vault visibility</span>
              <span className="esi-account-settings__row-desc">Applied when you create a new vault.</span>
            </span>
            <select
              className="esi-account-settings__select"
              value={privateProfile.defaultVaultVisibility}
              onChange={(e) => {
                const value = e.target.value as PrivateProfile["defaultVaultVisibility"];
                setPrivateProfile({ ...privateProfile, defaultVaultVisibility: value });
                void patchProfile({ defaultVaultVisibility: value });
              }}
            >
              <option value="private">Private</option>
              <option value="unlisted">Unlisted</option>
              <option value="public">Public</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
