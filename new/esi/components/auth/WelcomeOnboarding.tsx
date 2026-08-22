"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

function sanitizeNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

type HandleStatus = "idle" | "checking" | "available" | "taken" | "invalid";

type Props = {
  initialHandle: string;
  initialDisplayName: string;
  defaultNext?: string;
};

export function WelcomeOnboarding({
  initialHandle,
  initialDisplayName,
  defaultNext = "/explore",
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [handle, setHandle] = useState(initialHandle);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanHandle = handle.replace(/^@/, "");
  const publicHost = FREE_SIGNUP.welcome.publicHost;

  useEffect(() => {
    const value = cleanHandle.trim();
    if (value.length < 3) {
      setHandleStatus(value.length === 0 ? "idle" : "invalid");
      return;
    }

    let cancelled = false;
    setHandleStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/profile/handle?handle=${encodeURIComponent(value)}`,
          { credentials: "include" }
        );
        const data = await readJsonResponse(res);
        if (cancelled) return;
        if (!res.ok) {
          setHandleStatus("invalid");
          return;
        }
        if (data.reason === "invalid") {
          setHandleStatus("invalid");
        } else if (data.available === true) {
          setHandleStatus("available");
        } else {
          setHandleStatus("taken");
        }
      } catch {
        if (!cancelled) setHandleStatus("invalid");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanHandle]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (handleStatus !== "available") {
      setError(
        handleStatus === "taken"
          ? "That handle is already taken."
          : "Choose an available handle to continue."
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: cleanHandle,
          displayName: displayName.trim(),
          tagline: tagline.trim(),
          bio: bio.trim(),
          avatarUrl: avatarPreview,
          onboardingComplete: true,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not save profile"));
      try {
        await fetch("/api/auth/remember-ii1-handle", { method: "POST", credentials: "include" });
      } catch {
        /* remember cookie is best-effort */
      }
      const destination = sanitizeNext(searchParams.get("next")) ?? defaultNext;
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const handleHint =
    handleStatus === "checking"
      ? "Checking availability…"
      : handleStatus === "available"
        ? "Handle is available"
        : handleStatus === "taken"
          ? "That handle is taken"
          : handleStatus === "invalid"
            ? "Use 3–40 letters, numbers, dots, dashes, or underscores"
            : null;

  return (
    <form className="esi-welcome-page__form" onSubmit={submit}>
      <p className="esi-welcome-page__url">
        Your public URL:{" "}
        <strong>
          {publicHost}/@{cleanHandle || "your-handle"}
        </strong>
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
            aria-describedby="esi-welcome-handle-status"
          />
        </div>
        {handleHint ? (
          <p
            id="esi-welcome-handle-status"
            className={`esi-welcome-page__handle-status${
              handleStatus === "available"
                ? " is-ok"
                : handleStatus === "taken" || handleStatus === "invalid"
                  ? " is-bad"
                  : ""
            }`}
          >
            {handleHint}
          </p>
        ) : (
          <span id="esi-welcome-handle-status" className="sr-only">
            Enter a handle to check availability
          </span>
        )}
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
          placeholder="Optional"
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
          placeholder="Optional"
          maxLength={500}
        />
      </label>

      {error ? <p className="esi-checkout-split__error">{error}</p> : null}

      <button
        type="submit"
        className="esi-checkout-split__submit"
        disabled={saving || handleStatus !== "available"}
      >
        {saving ? "Saving…" : FREE_SIGNUP.welcome.submit}
      </button>

      <p className="esi-welcome-page__hint">
        You can edit this anytime in <Link href="/account/profile">Settings</Link>. Next up: the II.I
        feed.
      </p>
    </form>
  );
}
