"use client";

import { useEffect, useState } from "react";
import {
  loadProfileState,
  saveProfileState,
  updatePrivateProfile,
  updatePublicProfile,
} from "@/lib/client/profile-store";
import type { EsiProfileState } from "@/types/profile";

export function ProfileSettings() {
  const [profile, setProfile] = useState<EsiProfileState | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/me", { credentials: "include" });
        if (res.ok) {
          const json = (await res.json()) as { ownerHandle?: string; displayName?: string };
          setProfile(loadProfileState(json.ownerHandle ?? "you", json.displayName ?? "You"));
          return;
        }
      } catch {
        // fallback
      }
      setProfile(loadProfileState());
    }
    load();
  }, []);

  if (!profile) return null;

  function flashSaved() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  function savePublic(patch: Partial<EsiProfileState["public"]>) {
    const next = updatePublicProfile(profile!, patch);
    setProfile(next);
    flashSaved();
  }

  function savePrivate(patch: Partial<EsiProfileState["private"]>) {
    const next = updatePrivateProfile(profile!, patch);
    setProfile(next);
    flashSaved();
  }

  function saveAvatar(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        savePublic({ avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="esi-profile-settings space-y-8">
      {saved ? <p className="esi-profile-settings__saved">Saved</p> : null}

      <section className="esi-profile-settings__block">
        <h3 className="esi-profile-settings__title">Public profile</h3>
        <p className="esi-profile-settings__sub">Shown on your feed and portfolio.</p>
        <div className="esi-profile-settings__fields">
          <label className="esi-profile-settings__field">
            <span>Handle</span>
            <input
              value={profile.public.handle}
              onChange={(e) => setProfile(updatePublicProfile(profile, { handle: e.target.value }))}
              onBlur={() => saveProfileState(profile)}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Display name</span>
            <input
              value={profile.public.displayName}
              onChange={(e) =>
                setProfile(updatePublicProfile(profile, { displayName: e.target.value }))
              }
              onBlur={() => saveProfileState(profile)}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Tagline</span>
            <input
              value={profile.public.tagline}
              onChange={(e) => setProfile(updatePublicProfile(profile, { tagline: e.target.value }))}
              onBlur={() => saveProfileState(profile)}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Bio</span>
            <textarea
              rows={3}
              value={profile.public.bio}
              onChange={(e) => setProfile(updatePublicProfile(profile, { bio: e.target.value }))}
              onBlur={() => saveProfileState(profile)}
            />
          </label>
          <label className="esi-profile-settings__field">
            <span>Profile photo</span>
            <input type="file" accept="image/*" onChange={(e) => saveAvatar(e.target.files?.[0] ?? null)} />
          </label>
        </div>
      </section>

      <section className="esi-profile-settings__block">
        <h3 className="esi-profile-settings__title">Private studio</h3>
        <p className="esi-profile-settings__sub">Behind-the-scenes note — only you see this.</p>
        <label className="esi-profile-settings__field">
          <span>Studio note</span>
          <textarea
            rows={3}
            value={profile.private.studioNote}
            onChange={(e) =>
              setProfile(updatePrivateProfile(profile, { studioNote: e.target.value }))
            }
            onBlur={() => {
              saveProfileState(profile);
              flashSaved();
            }}
          />
        </label>
        <label className="esi-profile-settings__field">
          <span>Default vault visibility for new vaults</span>
          <select
            value={profile.private.defaultVaultVisibility}
            onChange={(e) =>
              savePrivate({
                defaultVaultVisibility: e.target.value as "private" | "unlisted" | "public",
              })
            }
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
