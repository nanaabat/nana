"use client";

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "ii1-search-dock-pos";

type SearchScope = "all" | "profiles" | "posts";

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

/** Mobile floating search dock: compact pill, expands to full input, draggable like Line dock. */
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
  const collapsedTapRef = useRef<{ x: number; y: number; armed: boolean } | null>(null);
  const {
    edge,
    dragging,
    isDraggable,
    dragThresholdPx,
    onDragHandleDown,
    onDragPointerDown,
    positionStyle,
  } = useDraggableDock(DOCK_POS_KEY, { disableAtMinWidth: 821 });

  const onCollapsedPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (!isDraggable) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      collapsedTapRef.current = { x: e.clientX, y: e.clientY, armed: true };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    [isDraggable],
  );

  const onCollapsedPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      const tap = collapsedTapRef.current;
      if (!tap?.armed || dragging) return;
      const dx = e.clientX - tap.x;
      const dy = e.clientY - tap.y;
      if (Math.hypot(dx, dy) < dragThresholdPx) return;
      tap.armed = false;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* ignore */
      }
      onDragHandleDown(tap.x, tap.y);
    },
    [dragThresholdPx, dragging, onDragHandleDown],
  );

  const onCollapsedPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      const tap = collapsedTapRef.current;
      collapsedTapRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* ignore */
      }
      if (tap?.armed && !dragging) {
        onExpandedChange(true);
      }
    },
    [dragging, onExpandedChange],
  );

  useEffect(() => {
    if (expanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [expanded]);

  return (
    <div
      className={`ii1-search-dock is-edge-${edge}${dragging ? " is-dragging" : ""}${expanded ? " is-expanded" : ""}${
        !isDraggable ? " ii1-search-dock--desktop" : ""
      }`}
      style={positionStyle}
      data-dock-edge={edge}
      role="search"
      aria-label="Search people and posts"
    >
      {isDraggable ? (
        <button
          type="button"
          className="ii1-search-dock__drag-handle"
          aria-label="Drag search bar"
          title="Drag to move"
          onPointerDown={onDragPointerDown}
        />
      ) : null}

      {!expanded ? (
        <button
          type="button"
          className="ii1-search-dock__collapsed"
          aria-label="Open search"
          onPointerDown={onCollapsedPointerDown}
          onPointerMove={onCollapsedPointerMove}
          onPointerUp={onCollapsedPointerUp}
          onPointerCancel={onCollapsedPointerUp}
        >
          <SearchIcon />
          <span className="ii1-search-dock__hint">Search people and posts</span>
        </button>
      ) : (
        <div className="ii1-search-dock__panel">
          <div className="ii1-search-dock__bar">
            <SearchIcon />
            <input
              ref={inputRef}
              type="search"
              className="ii1-search-dock__input"
              placeholder="Search people and posts"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              aria-label="Search people and posts"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {query.trim().length > 0 ? (
              <button
                type="button"
                className="ii1-search-dock__clear"
                aria-label="Clear search"
                onClick={onClear}
              >
                ×
              </button>
            ) : (
              <button
                type="button"
                className="ii1-search-dock__collapse"
                aria-label="Collapse search"
                onClick={() => onExpandedChange(false)}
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
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={scope === tab.id}
                  className={`ii1-search-dock__tab${scope === tab.id ? " is-on" : ""}`}
                  onClick={() => onScopeChange(tab.id)}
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
}
