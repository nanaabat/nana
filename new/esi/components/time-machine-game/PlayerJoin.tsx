"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import { PLAY_LINK_MESSAGE, requestPlayEmail } from "@/lib/time-machine-game/request-play-link";

type Delivery = {
  delivery?: "sent" | "preview" | "failed" | "unavailable";
  previewPath?: string;
  error?: string;
  username?: string;
};

export function PlayerJoin() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [returnEmail, setReturnEmail] = useState("");
  const [message, setMessage] = useState("");
  const [previewPath, setPreviewPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"join" | "return">("join");

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (error === "unavailable") setMessage("Player store is not configured.");
    if (error === "verify") setMessage("Confirm your email, then the game opens.");
  }, []);

  async function onJoin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setPreviewPath("");
    try {
      const res = await fetch("/api/tm-game/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email }),
      });
      const data = (await res.json()) as Delivery;
      if (!res.ok) {
        setMessage(data.error ?? "Could not join.");
        return;
      }
      if (data.delivery === "preview" && data.previewPath) {
        setPreviewPath(data.previewPath);
        setMessage("This host is not sending mail. Open the preview link to verify. It is not a verified flag.");
        return;
      }
      const link = await requestPlayEmail(email);
      if (!link.ok) {
        if (data.delivery === "sent") {
          setMessage("Check your email. The game opens after you verify.");
          return;
        }
        setMessage("The account is saved, and the email is not verified yet. Mail is not available on this host.");
        return;
      }
      setMessage(PLAY_LINK_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function onReturn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setPreviewPath("");
    try {
      const res = await fetch("/api/tm-game/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: returnEmail }),
      });
      const data = (await res.json()) as Delivery;
      const link = await requestPlayEmail(returnEmail);
      if (link.ok) {
        setMessage(PLAY_LINK_MESSAGE);
        return;
      }
      if (!res.ok) {
        setMessage(data.error ?? link.error);
        return;
      }
      if (data.delivery === "preview" && data.previewPath) {
        setPreviewPath(data.previewPath);
        setMessage("Preview sign-in link. This host is not sending mail.");
        return;
      }
      if (data.delivery === "unavailable" || data.delivery === "failed") {
        setMessage("No mail was sent. The player store has your account, and the email is still unverified until a link is used.");
        return;
      }
      setMessage("If that email is a player, a link is on its way.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-tm-game">
      <h1>Ready, human?</h1>
      <p>What should we call you?</p>
      {mode === "join" ? (
        <form className="esi-tm-form" onSubmit={onJoin}>
          <label>
            <span className="sr-only">Username</span>
            <input
              name="username"
              autoComplete="username"
              placeholder="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label>
            <span className="sr-only">Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <BracketButton type="submit" disabled={busy}>
            JOIN THE PLAYERS
          </BracketButton>
        </form>
      ) : (
        <form className="esi-tm-form" onSubmit={onReturn}>
          <label>
            <span className="sr-only">Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={returnEmail}
              onChange={(event) => setReturnEmail(event.target.value)}
              required
            />
          </label>
          <BracketButton type="submit" disabled={busy}>
            Send my link
          </BracketButton>
        </form>
      )}
      <button type="button" className="esi-tm-text" onClick={() => setMode(mode === "join" ? "return" : "join")}>
        {mode === "join" ? "I've played before" : "New player"}
      </button>
      {message ? <p>{message}</p> : null}
      {previewPath ? (
        <a className="esi-tm-text" href={previewPath}>
          Open preview verification
        </a>
      ) : null}
    </div>
  );
}
