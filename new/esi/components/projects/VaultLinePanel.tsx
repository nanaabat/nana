"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import {
  CHAINS_INBOX_HREF,
  THREAD_LINE_COPY,
  VAULT_CHAIN_COPY,
  parsePinupLineChip,
  threadLineHref,
} from "@/lib/projects/line";

type LineMsg = {
  id: string;
  author_id: string;
  author_display_name: string;
  body: string;
  created_at: string;
};

type Props = {
  projectId: string;
  /** Focus compose when URL has line=vault */
  autofocus?: boolean;
};

export function VaultLinePanel({ projectId, autofocus }: Props) {
  const [messages, setMessages] = useState<LineMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/chat`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as { messages?: LineMsg[]; error?: string };
    if (!res.ok) {
      setError(json.error || "Could not load vault chain.");
      return;
    }
    setMessages(Array.isArray(json.messages) ? json.messages : []);
    setError(null);
  }, [projectId]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 12000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (autofocus) inputRef.current?.focus();
  }, [autofocus]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not send.");
        return;
      }
      setDraft("");
      await load();
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="esi-vault-line" aria-label="Vault chain">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Vault chain</p>
          <p className="esi-vault-desk__lede">{VAULT_CHAIN_COPY}</p>
        </div>
        <Link href={CHAINS_INBOX_HREF} className="esi-vault-desk__chip">
          Your chains
        </Link>
      </div>
      <p className="esi-vault-desk__hint">{THREAD_LINE_COPY}</p>

      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}

      <div className="esi-vault-line__feed" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <p className="esi-vault-desk__lede">No messages yet. Say hello or drop an Office Hours chip from Desk.</p>
        ) : (
          messages.map((m) => {
            const chip = parsePinupLineChip(m.body);
            const plain = chip
              ? m.body
                  .split("\n")
                  .filter((l) => !/^📌\s*Pinup\b/i.test(l) && !/^line-pinup:/i.test(l))
                  .join("\n")
                  .trim()
              : m.body;
            return (
              <article key={m.id} className="esi-vault-line__msg">
                <header className="esi-vault-line__meta">
                  <span>{m.author_display_name || "Member"}</span>
                  <time dateTime={m.created_at}>
                    {m.created_at ? new Date(m.created_at).toLocaleString() : ""}
                  </time>
                </header>
                {chip ? (
                  <Link
                    href={threadLineHref(projectId, chip.pinupId)}
                    className="esi-vault-line__chip"
                  >
                    Office Hours · {chip.title}
                  </Link>
                ) : null}
                {plain ? <p className="esi-vault-line__body">{plain}</p> : null}
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="esi-vault-line__compose">
        <textarea
          ref={inputRef}
          className="esi-vault-hub__input"
          rows={2}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a line to the vault chain…"
          aria-label="Vault chain message"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Button type="button" onClick={() => void send()} disabled={sending || !draft.trim()}>
          {sending ? "Sending…" : "Send"}
        </Button>
      </div>
    </section>
  );
}
