"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

function sanitizeNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function maxBirthdayIso(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 13);
  return d.toISOString().slice(0, 10);
}

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

type Props = {
  initialHandle: string;
  initialDisplayName: string;
  defaultNext?: string;
};

async function patchProfile(body: Record<string, unknown>) {
  const res = await fetch("/api/profile", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await readJsonResponse(res);
  if (!res.ok) throw new Error(apiErrorMessage(data, "Could not save profile"));
  return data;
}

async function uploadAvatarLater(file: File) {
  try {
    const { uploadIi1ProcessMedia } = await import("@/lib/media/ii1-s3-upload-client");
    const { sanitizeAvatarUrl } = await import("@/lib/profile/avatar-url");
    const uploaded = await uploadIi1ProcessMedia(file);
    if (uploaded.mode !== "ref") return;
    const avatarUrl = sanitizeAvatarUrl(uploaded.mediaRef) || uploaded.mediaRef;
    if (!avatarUrl) return;
    await patchProfile({ avatarUrl });
  } catch {
    /* photo can be added later in Settings */
  }
}

/**
 * II.I profile finish: username, first name, last name, birthday.
 * Country is captured from IP on the server when you save (no extra copy).
 */
export function WelcomeOnboarding({
  initialHandle,
  initialDisplayName,
  defaultNext = "/explore",
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nameParts = initialDisplayName.trim().split(/\s+/).filter(Boolean);
  const [username, setUsername] = useState(initialHandle);
  const [firstName, setFirstName] = useState(nameParts[0] ?? "");
  const [lastName, setLastName] = useState(nameParts.slice(1).join(" "));
  const [birthday, setBirthday] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const avatarFileRef = useRef<File | null>(null);
  const submittingRef = useRef(false);

  const cleanUsername = username.replace(/^@/, "").trim().toLowerCase();
  const publicHost = FREE_SIGNUP.welcome.publicHost;
  const maxBirthday = maxBirthdayIso();

  useEffect(() => {
    const value = cleanUsername;
    if (value.length < 3) {
      setUsernameStatus(value.length === 0 ? "idle" : "invalid");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/profile/handle?handle=${encodeURIComponent(value)}`,
          { credentials: "include" },
        );
        const data = await readJsonResponse(res);
        if (cancelled) return;
        if (!res.ok || data.reason === "invalid") {
          setUsernameStatus("invalid");
          return;
        }
        setUsernameStatus(data.available === true ? "available" : "taken");
      } catch {
        if (!cancelled) setUsernameStatus("invalid");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanUsername]);

  function onFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    const el = e.target;
    if (!(el instanceof HTMLElement)) return;
    if (el.tagName === "TEXTAREA") return;
    if (el instanceof HTMLButtonElement && el.type === "submit") return;
    if (el instanceof HTMLInputElement && el.type === "file") return;
    if (el.closest(".esi-welcome-page__photo-pick")) return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    if (usernameStatus === "taken") {
      setError("That username is already taken.");
      return;
    }
    if (usernameStatus === "invalid" || cleanUsername.length < 3) {
      setError("Choose an available username to continue.");
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError("First name and last name are required.");
      return;
    }
    if (!birthday || birthday > maxBirthday) {
      setError("Enter a valid birthday. You must be at least 13.");
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setError(null);
    const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const photo = avatarFileRef.current;
    const destination = sanitizeNext(searchParams.get("next")) ?? defaultNext;

    try {
      await patchProfile({
        handle: cleanUsername,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        birthday,
        displayName,
        tagline: "",
        bio: "",
        captureCountry: true,
        onboardingComplete: true,
      });
      router.replace(destination);
      void fetch("/api/auth/remember-ii1-handle", {
        method: "POST",
        credentials: "include",
      }).catch(() => {
        /* remember cookie is best-effort */
      });
      if (photo) void uploadAvatarLater(photo);
    } catch (err) {
      submittingRef.current = false;
      setSaving(false);
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  const usernameHint =
    usernameStatus === "checking"
      ? "Checking availability…"
      : usernameStatus === "available"
        ? "Username is available"
        : usernameStatus === "taken"
          ? "That username is taken"
          : usernameStatus === "invalid"
            ? "Use 3–40 letters, numbers, dots, dashes, or underscores"
            : null;

  return (
    <form
      className="esi-welcome-page__form"
      onSubmit={(e) => void submit(e)}
      onKeyDown={onFormKeyDown}
    >
      <p className="esi-welcome-page__url">
        Your public URL:{" "}
        <strong>
          {publicHost}/@{cleanUsername || "username"}
        </strong>
      </p>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Username</span>
        <div className="esi-welcome-page__handle">
          <span aria-hidden>@</span>
          <input
            className="esi-checkout-split__input"
            value={cleanUsername}
            onChange={(e) => setUsername(e.target.value.replace(/^@/, ""))}
            required
            minLength={3}
            maxLength={40}
            autoComplete="username"
            pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*"
            aria-describedby="esi-welcome-username-status"
          />
        </div>
        {usernameHint ? (
          <p
            id="esi-welcome-username-status"
            className={`esi-welcome-page__handle-status${
              usernameStatus === "available"
                ? " is-ok"
                : usernameStatus === "taken" || usernameStatus === "invalid"
                  ? " is-bad"
                  : ""
            }`}
          >
            {usernameHint}
          </p>
        ) : (
          <span id="esi-welcome-username-status" className="sr-only">
            Enter a username to check availability
          </span>
        )}
      </label>

      <div className="esi-welcome-page__name-row">
        <label className="esi-checkout-split__field esi-checkout-split__field--plain">
          <span className="esi-welcome-page__label">First name</span>
          <input
            className="esi-checkout-split__input"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
            maxLength={80}
            autoComplete="given-name"
          />
        </label>
        <label className="esi-checkout-split__field esi-checkout-split__field--plain">
          <span className="esi-welcome-page__label">Last name</span>
          <input
            className="esi-checkout-split__input"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
            maxLength={80}
            autoComplete="family-name"
          />
        </label>
      </div>

      <label className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Birthday</span>
        <input
          className="esi-checkout-split__input"
          type="date"
          value={birthday}
          onChange={(e) => setBirthday(e.target.value)}
          required
          max={maxBirthday}
          autoComplete="bday"
        />
        <p className="esi-welcome-page__hint">Used for insights. Not shown on your public profile.</p>
      </label>

      <div className="esi-checkout-split__field esi-checkout-split__field--plain">
        <span className="esi-welcome-page__label">Profile photo</span>
        <div className="esi-welcome-page__photo">
          <div className="esi-welcome-page__photo-preview" aria-hidden>
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarPreview} alt="" />
            ) : (
              <span>
                {(firstName.trim()[0] || cleanUsername[0] || "?").toUpperCase()}
              </span>
            )}
          </div>
          <label className="esi-welcome-page__photo-pick">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                avatarFileRef.current = file;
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

      {error ? <p className="esi-checkout-split__error">{error}</p> : null}

      <button
        type="submit"
        className="esi-checkout-split__submit"
        aria-busy={saving}
        disabled={saving}
      >
        {saving ? "Saving…" : FREE_SIGNUP.welcome.submit}
      </button>

      <p className="esi-welcome-page__hint">
        You can edit this anytime in <Link href="/account/profile">Settings</Link>. Next: the II.I
        feed.
      </p>
    </form>
  );
}
