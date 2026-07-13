"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";

type RailProfileDockProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  isAdmin?: boolean;
};

function initialFor(name: string, email: string): string {
  const source = (name || email || "E").trim();
  return source.charAt(0).toUpperCase() || "E";
}

function GearIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M6.4 1.6h3.2l.3 1.5a4.8 4.8 0 0 1 1.2.7l1.5-.5 1.6 1.6-.5 1.5c.3.4.5.8.7 1.2l1.5.3v3.2l-1.5.3a4.8 4.8 0 0 1-.7 1.2l.5 1.5-1.6 1.6-1.5-.5a4.8 4.8 0 0 1-1.2.7l-.3 1.5H6.4l-.3-1.5a4.8 4.8 0 0 1-1.2-.7l-1.5.5-1.6-1.6.5-1.5a4.8 4.8 0 0 1-.7-1.2L.8 8.8V5.6l1.5-.3c.2-.4.4-.8.7-1.2l-.5-1.5L4.1 1.1l1.5.5c.4-.3.8-.5 1.2-.7L6.4 1.6Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

function planDisplay(planLabel: string): string {
  const t = planLabel.trim();
  if (!t) return "Free plan";
  if (/plan$/i.test(t)) return t;
  return `${t} plan`;
}

function isPaidPlan(planLabel: string): boolean {
  const t = planLabel.toLowerCase();
  return t.includes("pro") || t.includes("staff") || t.includes("team") || t.includes("enterprise");
}

/**
 * Docked rail footer (Cursor-style): name menu, plan upgrade, settings gear.
 */
export function RailProfileDock({
  userName,
  userEmail,
  planLabel,
  isAdmin = false,
}: RailProfileDockProps) {
  const router = useRouter();
  const nameMenuId = useId();
  const planMenuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [canSignOut, setCanSignOut] = useState(false);

  const displayName = userName || userEmail;
  const initial = initialFor(userName, userEmail);
  const planText = planDisplay(planLabel);
  const paid = isPaidPlan(planLabel);

  useEffect(() => {
    setCanSignOut(isSupabaseConfigured());
  }, []);

  useEffect(() => {
    if (!nameOpen && !planOpen) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setNameOpen(false);
        setPlanOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNameOpen(false);
        setPlanOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [nameOpen, planOpen]);

  const signOut = useCallback(async () => {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    router.push("/");
    router.refresh();
  }, [router]);

  return (
    <div className="esi-rail-dock" ref={rootRef}>
      <div className="esi-rail-dock__row">
        <span className="esi-workspace__rail-avatar" aria-hidden>
          {initial}
        </span>
        <div className="esi-rail-dock__text">
          <button
            type="button"
            className="esi-rail-dock__name"
            aria-expanded={nameOpen}
            aria-controls={nameMenuId}
            aria-haspopup="menu"
            title="Account menu"
            onClick={() => {
              setPlanOpen(false);
              setNameOpen((v) => !v);
            }}
          >
            {displayName}
          </button>
          <button
            type="button"
            className="esi-rail-dock__plan"
            aria-expanded={planOpen}
            aria-controls={planMenuId}
            aria-haspopup="dialog"
            title={paid ? "Manage plan" : "Upgrade your plan"}
            onClick={() => {
              setNameOpen(false);
              setPlanOpen((v) => !v);
            }}
          >
            {planText}
            {isAdmin ? <span className="esi-rail-dock__admin"> · Admin</span> : null}
          </button>
        </div>
        <Link
          href="/account/profile"
          className="esi-rail-dock__settings"
          title="Settings"
          aria-label="Settings"
        >
          <GearIcon />
        </Link>
      </div>

      {nameOpen ? (
        <div id={nameMenuId} className="esi-rail-dock__menu" role="menu">
          <Link
            href="/account/profile"
            className="esi-rail-dock__menu-item"
            role="menuitem"
            onClick={() => setNameOpen(false)}
          >
            Profile
          </Link>
          <Link
            href="/account/desktop"
            className="esi-rail-dock__menu-item"
            role="menuitem"
            onClick={() => setNameOpen(false)}
          >
            Download desktop
          </Link>
          <Link
            href="/contact-sales"
            className="esi-rail-dock__menu-item"
            role="menuitem"
            onClick={() => setNameOpen(false)}
          >
            Contact us
          </Link>
          {canSignOut ? (
            <button
              type="button"
              className="esi-rail-dock__menu-item"
              role="menuitem"
              onClick={() => {
                setNameOpen(false);
                void signOut();
              }}
            >
              Log out
            </button>
          ) : null}
        </div>
      ) : null}

      {planOpen ? (
        <div id={planMenuId} className="esi-rail-dock__plan-box" role="dialog" aria-label="Plan">
          <p className="esi-rail-dock__plan-box-title">
            {paid ? "Your plan" : "Upgrade your plan"}
          </p>
          <p className="esi-rail-dock__plan-box-body">
            {paid
              ? `You are on ${planText}. Manage billing or switch tiers anytime.`
              : "Unlock Chronicle privacy, Echo, Orwrd, Inum, Mist, and more with Pro."}
          </p>
          <Link
            href="/account/plan"
            className="esi-rail-dock__plan-box-cta"
            onClick={() => setPlanOpen(false)}
          >
            {paid ? "Manage plan" : "Upgrade plan"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
