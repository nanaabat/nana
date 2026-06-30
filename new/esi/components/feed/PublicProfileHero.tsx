"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { PublicProfile } from "@/types/profile";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ImageCropDialog, FramedImage } from "@/components/ui/ImageFrameEditor";

type PublicProfileHeroProps = {
  profile: PublicProfile;
  isOwner?: boolean;
  onProfileChange?: (profile: PublicProfile, publicUrl?: string) => void;
};

export function PublicProfileHero({ profile, isOwner = false, onProfileChange }: PublicProfileHeroProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarPosition, setAvatarPosition] = useState(profile.avatarObjectPosition ?? "50% 50%");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const display = editing ? draft : profile;

  const initials = display.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function patchProfile(body: Record<string, unknown>) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not save profile"));

      const nextPublic = data.public as PublicProfile;
      const publicUrl = typeof data.publicUrl === "string" ? data.publicUrl : undefined;
      setDraft(nextPublic);
      onProfileChange?.(nextPublic, publicUrl);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1500);

      if (publicUrl && body.handle && publicUrl !== `/u/${profile.handle}`) {
        router.push(publicUrl);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function saveEdits() {
    void patchProfile({
      handle: draft.handle.replace(/^@/, ""),
      displayName: draft.displayName.trim(),
      tagline: draft.tagline.trim(),
      bio: draft.bio.trim(),
    });
    setEditing(false);
  }

  function onFilePicked(file: File | null) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("Photo must be under 4 MB.");
      return;
    }
    setCropFile(file);
  }

  function saveAvatarDataUrl(dataUrl: string) {
    setCropFile(null);
    setDraft((prev) => ({ ...prev, avatarUrl: dataUrl }));
    void patchProfile({ avatarUrl: dataUrl, avatarObjectPosition: avatarPosition });
  }

  function saveAvatarPosition(position: string) {
    setAvatarPosition(position);
    if (display.avatarUrl) void patchProfile({ avatarObjectPosition: position });
  }

  return (
    <>
      {cropFile ? (
        <ImageCropDialog
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onConfirm={saveAvatarDataUrl}
          title="Adjust profile photo"
        />
      ) : null}
    <section className="esi-public-profile__hero">
      <div className="esi-public-profile__avatar-wrap">
        <button
          type="button"
          className={`esi-feed__avatar esi-public-profile__avatar${isOwner ? " is-editable" : ""}`}
          onClick={() => isOwner && fileRef.current?.click()}
          disabled={!isOwner}
          aria-label={isOwner ? "Change profile photo" : undefined}
        >
          {display.avatarUrl ? (
            <FramedImage
              src={display.avatarUrl}
              objectPosition={avatarPosition}
              editable={isOwner}
              onPositionChange={saveAvatarPosition}
              className="esi-public-profile__avatar-frame"
            />
          ) : (
            <span className="esi-feed__avatar-fallback">{initials}</span>
          )}
        </button>
        {isOwner ? (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="esi-public-profile__avatar-input"
              onChange={(e) => onFilePicked(e.target.files?.[0] ?? null)}
            />
            <span className="esi-public-profile__avatar-hint">
              {display.avatarUrl ? "Adjust photo" : "Add photo"}
            </span>
          </>
        ) : null}
      </div>

      <div className="esi-public-profile__identity">
        <div className="esi-public-profile__identity-head">
          {editing ? (
            <label className="esi-public-profile__edit-field">
              <span className="esi-public-profile__edit-label">Handle</span>
              <div className="esi-public-profile__handle-input">
                <span aria-hidden>@</span>
                <input
                  value={draft.handle.replace(/^@/, "")}
                  onChange={(e) =>
                    setDraft({ ...draft, handle: e.target.value.replace(/^@/, "") })
                  }
                  maxLength={40}
                />
              </div>
            </label>
          ) : (
            <h1 className="esi-public-profile__handle">@{display.handle}</h1>
          )}

          {isOwner ? (
            <div className="esi-public-profile__owner-actions">
              {editing ? (
                <>
                  <button
                    type="button"
                    className="esi-public-profile__edit-btn"
                    onClick={saveEdits}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                  <button
                    type="button"
                    className="esi-public-profile__edit-btn esi-public-profile__edit-btn--ghost"
                    onClick={() => {
                      setDraft(profile);
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="esi-public-profile__edit-btn"
                    onClick={() => setEditing(true)}
                  >
                    Edit profile
                  </button>
                  <Link href="/settings" className="esi-public-profile__edit-link">
                    Settings
                  </Link>
                </>
              )}
              {saved ? <span className="esi-public-profile__saved">Saved</span> : null}
            </div>
          ) : null}
        </div>

        {editing ? (
          <>
            <label className="esi-public-profile__edit-field">
              <span className="esi-public-profile__edit-label">Display name</span>
              <input
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                maxLength={80}
              />
            </label>
            <label className="esi-public-profile__edit-field">
              <span className="esi-public-profile__edit-label">Tagline</span>
              <input
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                maxLength={120}
              />
            </label>
            <label className="esi-public-profile__edit-field">
              <span className="esi-public-profile__edit-label">Bio</span>
              <textarea
                rows={3}
                value={draft.bio}
                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                maxLength={500}
              />
            </label>
          </>
        ) : (
          <>
            <p className="esi-public-profile__name">{display.displayName}</p>
            <p className="esi-public-profile__tagline">{display.tagline}</p>
            <p className="esi-public-profile__bio">{display.bio}</p>
          </>
        )}

        {error ? <p className="esi-public-profile__error">{error}</p> : null}

        <p className="esi-public-profile__powered">
          Powered by <span>aba</span>
        </p>
      </div>
    </section>
    </>
  );
}
