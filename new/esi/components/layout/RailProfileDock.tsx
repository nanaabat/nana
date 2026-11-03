"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { signOutFromBrowser } from "@/lib/auth/sign-out-client";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";

type RailProfileDockProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  isAdmin?: boolean;
  /** Public profile photo from esi_profiles.avatar_url */
  avatarUrl?: string | null;
};

function initialFor(name: string, email: string): string {
  const source = (name || email || "E").trim();
  return source.charAt(0).toUpperCase() || "E";
}

function GearIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="12"
        r="3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
  avatarUrl: avatarUrlProp = null,
}: RailProfileDockProps) {
  const router = useRouter();
  const nameMenuId = useId();
  const planMenuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [canSignOut, setCanSignOut] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(avatarUrlProp);

  const displayName = userName || userEmail;
  const initial = initialFor(userName, userEmail);
  const planText = planDisplay(planLabel);
  const paid = isPaidPlan(planLabel);

  useEffect(() => {
    setCanSignOut(isSupabaseConfigured());
  }, []);

  useEffect(() => {
    setAvatarUrl(avatarUrlProp);
  }, [avatarUrlProp]);

  useEffect(() => {
    if (avatarUrlProp) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include" });
        if (!res.ok) return;
        const json = (await res.json()) as { avatarUrl?: string | null };
        if (!cancelled && typeof json.avatarUrl === "string" && json.avatarUrl.trim()) {
          setAvatarUrl(json.avatarUrl.trim());
        }
      } catch {
        /* keep initials */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [avatarUrlProp]);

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
      await signOutFromBrowser();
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
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="esi-workspace__rail-avatar-img" />
          ) : (
            initial
          )}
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
              : `Unlock Chronicle privacy, ${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.inum}, ${DOUD_MODEL_DISPLAY.mist}, and more with Pro.`}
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
