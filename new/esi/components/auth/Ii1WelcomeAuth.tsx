"use client";

import { useEffect, useState } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

type HandleStatus = "idle" | "checking" | "available" | "taken" | "invalid";
type Tab = "signup" | "signin";

type Props = {
  rememberedHandle: string | null;
  returning: boolean;
  initialTab: Tab;
  authNext?: string;
};

export function Ii1WelcomeAuth({
  rememberedHandle,
  returning,
  initialTab,
  authNext = "/explore",
}: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [handle, setHandle] = useState(rememberedHandle ?? "");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [savedHandle, setSavedHandle] = useState(rememberedHandle);
  const [handleError, setHandleError] = useState<string | null>(null);

  const cleanHandle = handle.replace(/^@/, "").trim().toLowerCase();

  useEffect(() => {
    if (tab !== "signup") return;
    const value = cleanHandle;
    if (value.length < 3) {
      setHandleStatus(value.length === 0 ? "idle" : "invalid");
      return;
    }

    let cancelled = false;
    setHandleStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/handle?handle=${encodeURIComponent(value)}`, {
          credentials: "include",
        });
        const data = await readJsonResponse(res);
        if (cancelled) return;
        if (!res.ok || data.reason === "invalid") {
          setHandleStatus("invalid");
          return;
        }
        setHandleStatus(data.available === true ? "available" : "taken");
      } catch {
        if (!cancelled) setHandleStatus("invalid");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanHandle, tab]);

  async function persistPendingHandle() {
    setHandleError(null);
    if (handleStatus !== "available") {
      const message =
        handleStatus === "taken"
          ? "That handle is already taken."
          : "Choose an available handle to sign up.";
      setHandleError(message);
      throw new Error(message);
    }
    const res = await fetch("/api/auth/set-ii1-pending-handle", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: cleanHandle }),
    });
    const data = await readJsonResponse(res);
    if (!res.ok) {
      const message = apiErrorMessage(data, "Could not save handle");
      setHandleError(message);
      throw new Error(message);
    }
  }

  async function clearSavedHandle() {
    setSavedHandle(null);
    try {
      await fetch("/api/auth/clear-ii1-handle", { method: "POST", credentials: "include" });
    } catch {
      /* cookie clear is best-effort */
    }
  }

  const handleHint =
    tab !== "signup"
      ? null
      : handleStatus === "checking"
        ? "Checking availability…"
        : handleStatus === "available"
          ? "Handle is available"
          : handleStatus === "taken"
            ? "That handle is taken"
            : handleStatus === "invalid"
              ? "Use 3-40 letters, numbers, dots, dashes, or underscores"
              : null;

  return (
    <div className="esi-welcome-page__auth">
      <div className="esi-welcome-page__tabs" role="tablist" aria-label="II.I account">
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
                aria-describedby="esi-ii1-welcome-handle-status"
              />
            </div>
            {handleHint ? (
              <p
                id="esi-ii1-welcome-handle-status"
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
              <span id="esi-ii1-welcome-handle-status" className="sr-only">
                Enter a handle to check availability
              </span>
            )}
          </label>
          {handleError ? <p className="esi-checkout-split__error">{handleError}</p> : null}
          <LoginForm
            variant="signup"
            surface="ii1"
            authNext={authNext}
            onBeforeAuth={persistPendingHandle}
            onNeedSignin={() => setTab("signin")}
          />
        </>
      ) : (
        <>
          {savedHandle ? (
            <p className="esi-welcome-page__saved">
              @{savedHandle}
              <button type="button" className="esi-welcome-page__not-you" onClick={() => void clearSavedHandle()}>
                Not you?
              </button>
            </p>
          ) : null}
          <LoginForm
            variant="login"
            surface="ii1"
            returning={returning || Boolean(savedHandle)}
            authNext={authNext}
            onNeedSignup={() => setTab("signup")}
          />
        </>
      )}
    </div>
  );
}
