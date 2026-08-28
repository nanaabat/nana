"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import {
  II1_LINE_COMPOSE_PLACEHOLDER,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_FEED_EMPTY,
  II1_LINE_YOURS_EMPTY,
} from "@/lib/ii1/shipped-lines";
import { readShipLineSeedFromSearch } from "@/lib/ii1/line-work-ref";

type Props = {
  viewerHandle?: string | null;
  scope?: "feed" | "mine";
  showComposer?: boolean;
  /** Deep-linked Line id (?line=) to load and highlight. */
  focusLineId?: string | null;
  /** Open chain/ladder expanded on load (?chain=1). */
  openChain?: boolean;
  /** When false, feed stays mounted but skips scroll churn. */
  active?: boolean;
};

function clearDropQueryParams() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (
    !url.searchParams.has("ship") &&
    !url.searchParams.has("drop") &&
    !url.searchParams.has("seed")
  ) {
    return;
  }
  url.searchParams.delete("ship");
  url.searchParams.delete("drop");
  url.searchParams.delete("seed");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

export function Ii1PublicLinesFeed({
  viewerHandle: _viewerHandle,
  scope = "feed",
  showComposer = false,
  focusLineId = null,
  openChain = false,
  active = true,
}: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seedBody, setSeedBody] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [archiving, setArchiving] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { openShip, seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);
    if (openShip) setSheetOpen(true);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q =
        scope === "mine"
          ? "scope=mine&includeInactive=1"
          : "scope=feed";
      const feedRes = await fetch(`/api/ii1/lines?${q}`, {
        credentials: "include",
        cache: "no-store",
      });
      const feedData = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok) throw new Error(apiErrorMessage(feedData, "Could not load Lines"));
      const rows = (feedData as { lines?: Ii1ShippedLine[] }).lines ?? [];
      let merged = rows;
      if (focusLineId && scope === "feed" && !rows.some((r) => r.id === focusLineId)) {
        const oneRes = await fetch(`/api/ii1/lines/${encodeURIComponent(focusLineId)}`, {
          credentials: "include",
          cache: "no-store",
        });
        const oneData = await oneRes.json().catch(() => ({}));
        if (oneRes.ok) {
          const one = (oneData as { line?: Ii1ShippedLine }).line;
          if (one) merged = [one, ...rows];
        }
      }
      setLines(merged);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Lines");
      setLines([]);
    } finally {
      setLoading(false);
    }
  }, [scope, focusLineId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!focusLineId || loading || !active) return;
    const el = document.getElementById(`ii1-line-${focusLineId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusLineId, loading, lines, active]);

  async function archive(id: string) {
    setArchiving(id);
    try {
      const res = await fetch(`/api/ii1/lines/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archive: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not archive"));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not archive");
    } finally {
      setArchiving(null);
    }
  }

  const mineRoots = scope === "mine" ? lines.filter((l) => !l.replyToLineId) : lines;

  return (
    <div
      className={`ii1-line-feed${showComposer ? " ii1-line-feed--yours" : " ii1-line-feed--public"}`}
      aria-label={scope === "mine" ? "Your Lines" : "Line feed"}
    >
      {showComposer ? (
        <div className="ii1-line-feed__compose">
          <p className="ii1-line-feed__compose-label">{II1_LINE_COMPOSE_LABEL}</p>
          <Ii1ShipLineComposer
            variant="inline"
            seedBody={seedBody}
            placeholder={II1_LINE_COMPOSE_PLACEHOLDER}
            viewerHandle={_viewerHandle}
            onShipped={() => {
              setSeedBody("");
              clearDropQueryParams();
              void load();
            }}
          />
        </div>
      ) : null}

      {loading ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && mineRoots.length === 0 ? (
        <p className="ii1-line-feed__hint">
          {scope === "mine" ? II1_LINE_YOURS_EMPTY : II1_LINE_FEED_EMPTY}
        </p>
      ) : null}

      <ul className="ii1-line-feed__list">
        {mineRoots.map((line) => (
          <li
            key={line.id}
            id={`ii1-line-${line.id}`}
            className={`ii1-line-feed__item${focusLineId === line.id ? " is-focused" : ""}`}
          >
            <Ii1LineCard
              line={line}
              showMeta={scope === "mine"}
              allowReply
              viewerHandle={_viewerHandle}
              initialChainOpen={openChain && focusLineId === line.id}
              onArchive={scope === "mine" && line.active ? archive : undefined}
              archiving={archiving === line.id}
              onChanged={() => void load()}
            />
          </li>
        ))}
      </ul>

      <Ii1ShipLineComposer
        variant="sheet"
        open={sheetOpen}
        seedBody={seedBody}
        viewerHandle={_viewerHandle}
        onClose={() => {
          setSheetOpen(false);
          clearDropQueryParams();
        }}
        onShipped={() => {
          setSeedBody("");
          clearDropQueryParams();
          setSheetOpen(false);
          void load();
        }}
      />
    </div>
  );
}
