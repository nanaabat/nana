"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useDockChromeGesture } from "@/hooks/useDockChromeGesture";
import { useDockDoubleTapAction } from "@/hooks/useDockDoubleTapAction";
import { useDockFirstUseHint } from "@/hooks/useDockFirstUseHint";
import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "ii1-search-dock-pos";
const EXPAND_HINT_KEY = "ii1-search-dock-expand-hint";

const SEARCH_PLACEHOLDER = "Search people, posts, and Lines";

export type SearchScope = "all" | "profiles" | "posts" | "lines";

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  onClear: () => void;
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
  hasQuery: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  resultCountLabel?: string | null;
  /** Tabs and meta shown below the bar when expanded + query */
  children?: ReactNode;
};

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.65" />
      <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square" />
    </svg>
  );
}

function searchDockPortalHost(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.body;
}

/** Mobile floating search dock: compact pill, expands to full input, two-finger move like Line dock. */
export function Ii1SearchFloatingDock({
  query,
  onQueryChange,
  onClear,
  scope,
  onScopeChange,
  hasQuery,
  expanded,
  onExpandedChange,
  resultCountLabel,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalHost(searchDockPortalHost());
  }, []);

  const {
    edge,
    dragging,
    isDraggable,
    isVertical,
    repositionPointerHandlers,
    positionStyle,
  } = useDraggableDock(DOCK_POS_KEY, { disableAtMinWidth: 821, expanded });

  const { guardClick, shouldSuppressTap } = useDockChromeGesture({ dragging });

  const { showHint, dismissHint } = useDockFirstUseHint(EXPAND_HINT_KEY, isDraggable && !expanded);

  const { tryAction: tryExpand, armed: expandArmed } = useDockDoubleTapAction({
    requireDoubleTap: isDraggable,
    shouldSuppressTap,
    onAction: () => onExpandedChange(true),
    onDismissHint: dismissHint,
  });

  useEffect(() => {
    if (!expanded || !inputRef.current) return;
    inputRef.current.focus({ preventScroll: true });
  }, [expanded]);

  const expandLabel = isDraggable ? "Open search, double tap to expand" : "Open search";
  const expandTitle = isDraggable ? "Double tap to expand" : "Open search";
  const moveTitle = "Two-finger pinch to move";

  const dock = (
    <div
      className={`ii1-search-dock is-edge-${edge}${isVertical ? " is-vertical" : " is-horizontal"}${
        dragging ? " is-dragging" : ""
      }${expanded ? " is-expanded" : ""}${!isDraggable ? " ii1-search-dock--desktop" : ""}`}
      style={positionStyle}
      data-dock-edge={edge}
      role="search"
      aria-label={SEARCH_PLACEHOLDER}
      {...repositionPointerHandlers}
    >
      {isDraggable ? (
        <span className="ii1-search-dock__drag-handle" aria-hidden title={moveTitle} />
      ) : null}

      {!expanded ? (
        <button
          type="button"
          className={`ii1-search-dock__collapsed${expandArmed ? " is-expand-armed" : ""}`}
          aria-label={expandLabel}
          title={expandTitle}
          onClick={tryExpand}
        >
          <SearchIcon />
          <span className="ii1-search-dock__hint ii1-search-dock__hint--full">{SEARCH_PLACEHOLDER}</span>
          <span className="ii1-search-dock__hint ii1-search-dock__hint--side" aria-hidden>
            Search
          </span>
          {showHint ? (
            <span className="ii1-search-dock__action-hint" aria-hidden>
              Double tap
            </span>
          ) : null}
        </button>
      ) : (
        <div className="ii1-search-dock__panel">
          <div className="ii1-search-dock__bar">
            <SearchIcon />
            <input
              ref={inputRef}
              type="search"
              className="ii1-search-dock__input"
              placeholder={SEARCH_PLACEHOLDER}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              aria-label={SEARCH_PLACEHOLDER}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {query.trim().length > 0 ? (
              <button
                type="button"
                className="ii1-search-dock__clear"
                aria-label="Clear search"
                onClick={guardClick(onClear)}
              >
                ×
              </button>
            ) : (
              <button
                type="button"
                className="ii1-search-dock__collapse"
                aria-label="Collapse search"
                onClick={guardClick(() => onExpandedChange(false))}
              >
                ↓
              </button>
            )}
          </div>

          {hasQuery ? (
            <div className="ii1-search-dock__tabs" role="tablist" aria-label="Search results">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "profiles", label: "Profiles" },
                  { id: "posts", label: "Posts" },
                  { id: "lines", label: "Lines" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={scope === tab.id}
                  className={`ii1-search-dock__tab${scope === tab.id ? " is-on" : ""}`}
                  onClick={guardClick(() => onScopeChange(tab.id))}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          {resultCountLabel ? (
            <p className="ii1-search-dock__meta" aria-live="polite">
              {resultCountLabel}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );

  /* Portal out of the Search body scroller so position:fixed stays viewport-pinned on iOS. */
  if (portalHost) return createPortal(dock, portalHost);
  return dock;
}
