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

  if (loading || !publicProfile || !privateProfile) return null;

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

  function saveAvatar(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPublicProfile((prev) => (prev ? { ...prev, avatarUrl: reader.result as string } : prev));
        void patchProfile({ avatarUrl: reader.result as string });
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="esi-profile-settings space-y-8">
      {saved ? <p className="esi-profile-settings__saved">Saved</p> : null}

      {publicUrl ? (
        <p className="esi-profile-settings__public-link">
          Public page:{" "}
          <a href={publicUrl} target="_blank" rel="noopener noreferrer">
            {publicUrl}
          </a>
          {" · "}
          <a href={publicUrl.replace("/u/", "/@")} target="_blank" rel="noopener noreferrer">
            @{publicProfile.handle}
          </a>
        </p>
      ) : null}

      <section className="esi-profile-settings__block">
        <h3 className="esi-profile-settings__title">Public profile</h3>
        <p className="esi-profile-settings__sub">Shown on your feed and shareable portfolio page.</p>
        <div className="esi-profile-settings__fields">
          <label className="esi-profile-settings__field">
            <span>Handle</span>
            <input
              value={publicProfile.handle}
              onChange={(e) => setPublicProfile({ ...publicProfile, handle: e.target.value })}
              onBlur={() => patchProfile({ handle: publicProfile.handle })}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Display name</span>
            <input
              value={publicProfile.displayName}
              onChange={(e) => setPublicProfile({ ...publicProfile, displayName: e.target.value })}
              onBlur={() => patchProfile({ displayName: publicProfile.displayName })}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Tagline</span>
            <input
              value={publicProfile.tagline}
              onChange={(e) => setPublicProfile({ ...publicProfile, tagline: e.target.value })}
              onBlur={() => patchProfile({ tagline: publicProfile.tagline })}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Bio</span>
            <textarea
              rows={3}
              value={publicProfile.bio}
              onChange={(e) => setPublicProfile({ ...publicProfile, bio: e.target.value })}
              onBlur={() => patchProfile({ bio: publicProfile.bio })}
            />
          </label>
        <label className="esi-profile-settings__field">
          <span>Profile photo</span>
          <div className="esi-profile-settings__avatar-row">
            {publicProfile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={publicProfile.avatarUrl} alt="" className="esi-profile-settings__avatar-preview" />
            ) : (
              <span className="esi-profile-settings__avatar-empty">No photo</span>
            )}
            <input type="file" accept="image/*" onChange={(e) => saveAvatar(e.target.files?.[0] ?? null)} />
          </div>
        </label>
        </div>
        <label className="esi-profile-settings__field esi-profile-settings__field--checkbox">
          <input
            type="checkbox"
            checked={privateProfile.pulsePublic}
            onChange={(e) => {
              const pulsePublic = e.target.checked;
              setPrivateProfile({ ...privateProfile, pulsePublic });
              void patchProfile({ pulsePublic });
            }}
          />
          <span>Show pulse (activity heatmap + streak) on your public profile</span>
        </label>
      </section>

      <section className="esi-profile-settings__block">
        <h3 className="esi-profile-settings__title">Private studio</h3>
        <p className="esi-profile-settings__sub">Behind-the-scenes note — only you see this.</p>
        <label className="esi-profile-settings__field">
          <span>Studio note</span>
          <textarea
            rows={3}
            value={privateProfile.studioNote}
            onChange={(e) => setPrivateProfile({ ...privateProfile, studioNote: e.target.value })}
            onBlur={() => patchProfile({ studioNote: privateProfile.studioNote })}
          />
        </label>
        <label className="esi-profile-settings__field">
          <span>Default vault visibility for new vaults</span>
          <select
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
      </section>
    </div>
  );
}
