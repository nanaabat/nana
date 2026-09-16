"use client";

import { useEffect, useState } from "react";
import { Ii1AuthMethods } from "@/components/auth/Ii1AuthMethods";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";
type Tab = "signup" | "signin";

type Props = {
  rememberedHandle: string | null;
  returning: boolean;
  initialTab: Tab;
  authNext?: string;
  accountName?: string;
};

export function Ii1WelcomeAuth({
  rememberedHandle,
  returning,
  initialTab,
  authNext = "/explore",
  accountName = "II.I",
}: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [username, setUsername] = useState(rememberedHandle ?? "");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [savedUsername, setSavedUsername] = useState(rememberedHandle);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const cleanUsername = username.replace(/^@/, "").trim().toLowerCase();

  useEffect(() => {
    if (tab !== "signup") return;
    const value = cleanUsername;
    if (value.length < 3) {
      setUsernameStatus(value.length === 0 ? "idle" : "invalid");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/handle?handle=${encodeURIComponent(value)}`, {
          credentials: "include",
        });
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
  }, [cleanUsername, tab]);

  async function persistPendingUsername() {
    setUsernameError(null);
    if (usernameStatus !== "available") {
      const message =
        usernameStatus === "taken"
          ? "That username is already taken."
          : "Choose an available username to sign up.";
      setUsernameError(message);
      throw new Error(message);
    }
    const res = await fetch("/api/auth/set-ii1-pending-handle", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: cleanUsername }),
    });
    const data = await readJsonResponse(res);
    if (!res.ok) {
      const message = apiErrorMessage(data, "Could not save username");
      setUsernameError(message);
      throw new Error(message);
    }
  }

  async function clearSavedUsername() {
    setSavedUsername(null);
    try {
      await fetch("/api/auth/clear-ii1-handle", { method: "POST", credentials: "include" });
    } catch {
      /* cookie clear is best-effort */
    }
  }

  const usernameHint =
    tab !== "signup"
      ? null
      : usernameStatus === "checking"
        ? "Checking availability…"
        : usernameStatus === "available"
          ? "Username is available"
          : usernameStatus === "taken"
            ? "That username is taken"
            : usernameStatus === "invalid"
              ? "Use 3–40 letters, numbers, dots, dashes, or underscores"
              : null;

  return (
    <div className="esi-welcome-page__auth">
      <div className="esi-welcome-page__tabs" role="tablist" aria-label={`${accountName} account`}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signup"}
          className={`esi-welcome-page__tab${tab === "signup" ? " is-on" : ""}`}
          onClick={() => setTab("signup")}
        >
          Sign up
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signin"}
          className={`esi-welcome-page__tab${tab === "signin" ? " is-on" : ""}`}
          onClick={() => setTab("signin")}
        >
          Sign in
        </button>
      </div>

      {tab === "signup" ? (
        <>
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
                aria-describedby="esi-ii1-welcome-username-status"
              />
            </div>
            {usernameHint ? (
              <p
                id="esi-ii1-welcome-username-status"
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
              <span id="esi-ii1-welcome-username-status" className="sr-only">
                Enter a username to check availability
              </span>
            )}
          </label>
          {usernameError ? <p className="esi-checkout-split__error">{usernameError}</p> : null}
          <Ii1AuthMethods
            mode="signup"
            authNext={authNext}
            onBeforeAuth={persistPendingUsername}
            onNeedSignin={() => setTab("signin")}
          />
        </>
      ) : (
        <>
          {savedUsername && returning ? (
            <p className="esi-welcome-page__saved">
              Welcome back @{savedUsername}
              <button
                type="button"
                className="esi-welcome-page__not-you"
                onClick={() => void clearSavedUsername()}
              >
                Not you?
              </button>
            </p>
          ) : null}
          <Ii1AuthMethods
            mode="signin"
            authNext={authNext}
            rememberedUsername={savedUsername}
            onNeedSignup={() => setTab("signup")}
          />
        </>
      )}
    </div>
  );
}
