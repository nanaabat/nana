"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import { ClickBoard } from "@/components/time-machine-game/ClickBoard";
import { MomentRace } from "@/components/time-machine-game/MomentRace";
import { PLAY_LINK_MESSAGE } from "@/lib/time-machine-game/request-play-link";

type Delivery = {
  delivery?: "sent" | "preview" | "failed" | "unavailable";
  error?: string;
};

export function PlayerJoin() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [returnEmail, setReturnEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"join" | "return">("join");
  const [boardKey, setBoardKey] = useState(0);

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (error === "unavailable") setMessage("Player store is not configured.");
    if (error === "verify") setMessage("Confirm your email, then the game opens.");
  }, []);

  async function onJoin(event: FormEvent) {
    event.preventDefault();
    if (!username.trim() || !email.trim()) {
      setMessage("Add a username and email.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/tm-game/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email }),
      });
      const data = (await res.json()) as Delivery;
      if (!res.ok || data.delivery !== "sent") {
        setMessage(data.error ?? "Could not join.");
        return;
      }
      setMessage(PLAY_LINK_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function onReturn(event: FormEvent) {
    event.preventDefault();
    if (!returnEmail.trim()) {
      setMessage("Add an email.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/tm-game/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: returnEmail }),
      });
      const data = (await res.json()) as Delivery;
      if (!res.ok || data.delivery !== "sent") {
        setMessage(data.error ?? "Could not sign in.");
        return;
      }
      setMessage(PLAY_LINK_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-tm-game">
      <h1>Ready, human?</h1>
      <p>You make things. I remember how.</p>
      <p>Let's see what you can do with time.</p>
      <MomentRace onSaved={() => setBoardKey((key) => key + 1)} />
      <ClickBoard refreshKey={boardKey} />
      <details className="esi-click-long">
        <summary>The long game</summary>
      {mode === "join" ? (
        <form className="esi-tm-form" noValidate onSubmit={onJoin}>
          <label>
            <span className="sr-only">Username</span>
            <input
              name="username"
              autoComplete="username"
              placeholder="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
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
            />
          </label>
          <BracketButton type="submit" disabled={busy}>
            Let's Play
          </BracketButton>
        </form>
      ) : (
        <form className="esi-tm-form" noValidate onSubmit={onReturn}>
          <label>
            <span className="sr-only">Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={returnEmail}
              onChange={(event) => setReturnEmail(event.target.value)}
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
      </details>
    </div>
  );
}
