"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

function sanitizeNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

type Props = {
  initialHandle: string;
  initialDisplayName: string;
  initialTagline: string;
  initialBio: string;
};

export function WelcomeOnboarding({
  initialHandle,
  initialDisplayName,
  initialTagline,
  initialBio,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [handle, setHandle] = useState(initialHandle);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [tagline, setTagline] = useState(initialTagline);
  const [bio, setBio] = useState(initialBio);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: handle.replace(/^@/, ""),
          displayName: displayName.trim(),
          tagline: tagline.trim(),
          bio: bio.trim(),
          avatarUrl: avatarPreview,
          onboardingComplete: true,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not save profile"));
      const destination =
        sanitizeNext(searchParams.get("next")) ??
        (typeof data.publicUrl === "string" ? "/dashboard" : "/dashboard");
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const cleanHandle = handle.replace(/^@/, "");

  return (
    <form className="esi-welcome-page__form" onSubmit={submit}>
      <p className="esi-welcome-page__url">
        Your public URL: <strong>esi.design/@{cleanHandle || "your-handle"}</strong>
      </p>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Handle</span>
        <div className="esi-welcome-page__handle">
          <span aria-hidden>@</span>
          <input
            className="esi-checkout-split__input"
            value={cleanHandle}
            onChange={(e) => setHandle(e.target.value.replace(/^@/, ""))}
            required
            minLength={3}
            maxLength={40}
            autoComplete="username"
            pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*"
          />
        </div>
      </label>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Display name</span>
        <input
          className="esi-checkout-split__input"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          maxLength={80}
        />
      </label>

      <div className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Profile photo</span>
        <div className="esi-welcome-page__photo">
          <div className="esi-welcome-page__photo-preview" aria-hidden>
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarPreview} alt="" />
            ) : (
              <span>{(displayName.trim()[0] || cleanHandle[0] || "?").toUpperCase()}</span>
            )}
          </div>
          <label className="esi-welcome-page__photo-pick">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") setAvatarPreview(reader.result);
                };
                reader.readAsDataURL(file);
              }}
            />
            <span>{avatarPreview ? "Change photo" : "Upload photo"}</span>
          </label>
        </div>
      </div>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Tagline</span>
        <input
          className="esi-checkout-split__input"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Live builds · real moments · public portfolio"
          maxLength={120}
        />
      </label>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Bio</span>
        <textarea
          className="esi-checkout-split__input esi-welcome-page__bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={500}
        />
      </label>

      {error ? <p className="esi-checkout-split__error">{error}</p> : null}

      <button type="submit" className="esi-checkout-split__submit" disabled={saving}>
        {saving ? "Saving…" : FREE_SIGNUP.welcome.submit}
      </button>

      <p className="esi-welcome-page__hint">
        You can edit this anytime in <Link href="/account/profile">Settings</Link>. Next up: your
        dashboard — Free and Pro both include it.
      </p>
    </form>
  );
}
