"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BracketButton } from "@/components/time-machine-game/BracketControl";

type Delivery = {
  delivery?: "sent" | "preview" | "failed" | "unavailable";
  previewPath?: string;
  error?: string;
  username?: string;
};

export function PlayerJoin() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [returnEmail, setReturnEmail] = useState("");
  const [message, setMessage] = useState("");
  const [previewPath, setPreviewPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"join" | "return">("join");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tm-game/session")
      .then((res) => res.json())
      .then((data: { player?: { verified?: boolean } | null }) => {
        if (!cancelled && data.player?.verified) router.replace("/time-travel/play/challenges");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [router]);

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
      if (data.delivery === "sent") {
        setMessage("Check your email. The game opens after you verify.");
        return;
      }
      setMessage("The account is saved, and the email is not verified yet. Mail is not available on this host.");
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
      if (!res.ok) {
        setMessage(data.error ?? "Could not send a link.");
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
          <BracketButton disabled={busy}>Join the Players</BracketButton>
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
          <BracketButton disabled={busy}>Send my link</BracketButton>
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
