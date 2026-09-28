"use client";

import { useEffect, useState } from "react";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { DOUD_CAMPUS_PRICING_PATH } from "@/lib/doud-campus/program";

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

type Props = {
  signedIn: boolean;
  needsUsername: boolean;
  initialHandle: string;
  displayName: string;
};

export function ContinueToDoud({
  signedIn,
  needsUsername,
  initialHandle,
  displayName,
}: Props) {
  const [username, setUsername] = useState(initialHandle);
  const [status, setStatus] = useState<UsernameStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clean = username.replace(/^@/, "").trim().toLowerCase();
  const showUsername = !signedIn || needsUsername;

  useEffect(() => {
    if (!showUsername) return;
    if (clean.length < 3) {
      setStatus(clean.length === 0 ? "idle" : "invalid");
      return;
    }
    let cancelled = false;
    setStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/handle?handle=${encodeURIComponent(clean)}`, {
          credentials: "include",
        });
        const data = await readJsonResponse(res);
        if (cancelled) return;
        if (!res.ok) {
          setStatus("error");
          return;
        }
        if (data.reason === "invalid") {
          setStatus("invalid");
          return;
        }
        setStatus(data.available === true ? "available" : "taken");
      } catch {
        if (!cancelled) setStatus("invalid");
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clean, showUsername]);

  const hint =
    status === "checking"
      ? "Checking availability..."
      : status === "available"
        ? "Username is available"
        : status === "taken"
          ? "That username is taken"
          : status === "invalid"
            ? "Use 3 to 40 letters, numbers, dots, dashes, or underscores"
            : status === "error"
              ? "Could not check that username. Try again."
              : null;

  async function continueToDoud() {
    setError(null);
    if (!needsUsername && signedIn) {
      window.location.assign(DOUD_CAMPUS_PRICING_PATH);
      return;
    }
    if (status === "taken" || status === "invalid" || clean.length < 3) {
      setError("Choose an available username to continue.");
      return;
    }
    if (status === "checking" || status === "idle") {
      setError("Wait until the username check finishes.");
      return;
    }
    if (!signedIn) {
      setBusy(true);
      try {
        const saved = await fetch("/api/auth/set-ii1-pending-handle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle: clean }),
        });
        const savedBody = await readJsonResponse(saved);
        if (!saved.ok) {
          setError(apiErrorMessage(savedBody, "Could not save that username."));
          setBusy(false);
          return;
        }
        window.location.assign(googleAuthStartPath("signup", DOUD_CAMPUS_PRICING_PATH));
      } catch {
        setError("Could not save that username.");
        setBusy(false);
      }
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: clean,
          displayName: displayName.trim() || undefined,
          signupProvider: "google",
          onboardingComplete: true,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        setError(apiErrorMessage(data, "Could not save that username."));
        setBusy(false);
        return;
      }
      window.location.assign(DOUD_CAMPUS_PRICING_PATH);
    } catch {
      setError("Could not save that username.");
      setBusy(false);
    }
  }

  return (
    <section className="esi-doud-campus-step" aria-labelledby="continue-doud-title">
      <p className="esi-doud-campus__kicker">Doud Campus</p>
      <h1 id="continue-doud-title" className="esi-doud-campus-step__title">
        Continue to Doud
      </h1>
      {showUsername ? (
        <>
          <p className="esi-doud-campus-step__lede">
            {signedIn
              ? "This Google account is new here. Pick a username for Doud."
              : "No Doud account yet. Pick a username, then continue with Google."}
          </p>
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Username</span>
            <span className="esi-doud-campus-step__handle">
              <span aria-hidden>@</span>
              <input
                className="esi-careers-field__input"
                value={clean}
                onChange={(event) => setUsername(event.target.value.replace(/^@/, ""))}
                autoComplete="username"
                minLength={3}
                maxLength={40}
                required
                pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*"
                aria-describedby="continue-doud-username"
              />
            </span>
          </label>
          {hint ? (
            <p
              id="continue-doud-username"
              className={`esi-doud-campus-step__hint${
                status === "available" ? " is-ok" : status === "taken" || status === "invalid" || status === "error" ? " is-bad" : ""
              }`}
            >
              {hint}
            </p>
          ) : (
            <span id="continue-doud-username" className="sr-only">
              Enter a username to check availability
            </span>
          )}
        </>
      ) : null}
      {signedIn && !needsUsername ? (
        <p className="esi-doud-campus-step__lede">
          Signed in as @{clean || initialHandle}. Next is the student plan.
        </p>
      ) : null}
      <button
        type="button"
        className="esi-doud-campus__doud"
        disabled={busy || (showUsername && status !== "available")}
        onClick={() => void continueToDoud()}
      >
        {busy ? "Saving username..." : "Continue to Doud"}
      </button>
      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
