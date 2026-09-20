"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { signOutFromBrowser } from "@/lib/auth/sign-out-client";

type SettingsRow = {
  id: string;
  label: string;
  href?: string;
  action?: "sign-out";
  icon: ReactNode;
  searchText: string;
};

type SettingsSection = {
  id: string;
  title: string;
  rows: SettingsRow[];
};

function ChevronIcon() {
  return (
    <svg className="ii1-profile-settings__chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span className="ii1-profile-settings__icon" aria-hidden>
      {children}
    </span>
  );
}

const ICONS = {
  account: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="3.75" stroke="currentColor" strokeWidth="1.75" />
      <path d="M5.5 19.5c1.6-2.6 3.9-4 6.5-4s4.9 1.4 6.5 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  plan: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M4 10h16M8 15h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  saved: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M6 4h12v16l-6-3.5L6 20V4Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  ),
  archive: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="3" width="16" height="5" rx="1" stroke="currentColor" strokeWidth="1.75" />
      <path d="M6 8v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8" stroke="currentColor" strokeWidth="1.75" />
      <path d="M10 12h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  activity: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20.4s-7.4-4.5-7.4-9.5A4 4 0 0 1 12 7.2a4 4 0 0 1 7.4 3.7c0 5-7.4 9.5-7.4 9.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  ),
  notifications: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4.5c-2.8 0-5 2-5 5.2v2.1c0 .7-.3 1.4-.7 1.9L5 16h14l-1.3-2.3c-.4-.5-.7-1.2-.7-1.9V9.7c0-3.2-2.2-5.2-5-5.2Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10 18.5a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  insights: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 18V6l8-3 8 3v12l-8 3-8-3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M12 3v18M4 6l8 3 8-3" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  ),
  install: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 4v10M8.5 10.5 12 14l3.5-3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 18h14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  signOut: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M14 12H4M18 8l4 4-4 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
} as const;

const SECTIONS: SettingsSection[] = [
  {
    id: "account",
    title: "Your account",
    rows: [
      {
        id: "edit-profile",
        label: "Edit profile",
        href: "/account/profile",
        icon: ICONS.account,
        searchText: "edit profile account handle bio avatar name",
      },
      {
        id: "account-plan",
        label: "Plan",
        href: "/account/plan",
        icon: ICONS.plan,
        searchText: "plan billing subscription",
      },
    ],
  },
  {
    id: "usage",
    title: "How you use II.I",
    rows: [
      {
        id: "notifications",
        label: "Notifications",
        href: "/explore/activity",
        icon: ICONS.notifications,
        searchText: "notifications alerts likes comments activity history",
      },
      {
        id: "saved",
        label: "Saved",
        href: "/explore/profile?tab=saved",
        icon: ICONS.saved,
        searchText: "saved bookmarks posts",
      },
      {
        id: "process",
        label: "Process",
        href: "/explore/profile?tab=process",
        icon: ICONS.archive,
        searchText: "process filmstrip seals moments",
      },
      {
        id: "tagged",
        label: "Tagged",
        href: "/explore/profile?tab=tagged",
        icon: ICONS.account,
        searchText: "tagged people photos",
      },
      {
        id: "drafts",
        label: "Drafts",
        href: "/explore/profile?tab=drafts",
        icon: ICONS.archive,
        searchText: "drafts unpublished posts",
      },
      {
        id: "archive",
        label: "Archive",
        href: "/explore/profile/archive",
        icon: ICONS.archive,
        searchText: "archive hidden posts",
      },
    ],
  },
  {
    id: "tools",
    title: "Insights and tools",
    rows: [
      {
        id: "insights",
        label: "Insights",
        href: "/explore/insights",
        icon: ICONS.insights,
        searchText: "insights views likes performance",
      },
      {
        id: "install",
        label: "Install II.I",
        href: "/explore/install",
        icon: ICONS.install,
        searchText: "install app pwa home screen",
      },
      {
        id: "sign-out",
        label: "Sign out",
        action: "sign-out",
        icon: ICONS.signOut,
        searchText: "sign out log out",
      },
    ],
  },
];

function SettingsRowLink({ row, onSignOut }: { row: SettingsRow; onSignOut: () => void }) {
  const inner = (
    <>
      <RowIcon>{row.icon}</RowIcon>
      <span className="ii1-profile-settings__label">{row.label}</span>
      {row.action !== "sign-out" ? <ChevronIcon /> : null}
    </>
  );

  if (row.action === "sign-out") {
    return (
      <button type="button" className="ii1-profile-settings__row ii1-profile-settings__row--action" onClick={onSignOut}>
        {inner}
      </button>
    );
  }

  if (!row.href) return null;

  return (
    <Link href={row.href} className="ii1-profile-settings__row">
      {inner}
    </Link>
  );
}

export function Ii1ProfileSettings() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return SECTIONS;
    return SECTIONS.map((section) => {
      const sectionMatch = section.title.toLowerCase().includes(normalizedQuery);
      const rows = section.rows.filter(
        (row) =>
          sectionMatch ||
          row.label.toLowerCase().includes(normalizedQuery) ||
          row.searchText.toLowerCase().includes(normalizedQuery),
      );
      return { ...section, rows };
    }).filter((section) => section.rows.length > 0);
  }, [normalizedQuery]);

  async function signOut() {
    try {
      await signOutFromBrowser();
    } catch {
      // continue
    }
    router.push("/");
    router.refresh();
  }

  return (
    <section className="ii1-profile-settings" aria-label="Settings and activity">
      <header className="ii1-profile-settings__head">
        <Link href="/explore/profile" className="ii1-profile-settings__back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M14.5 6 9 12l5.5 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Profile
        </Link>
        <h1 className="ii1-profile-settings__title">Settings and activity</h1>
      </header>

      <label className="ii1-profile-settings__search-wrap">
        <span className="sr-only">Search settings</span>
        <svg className="ii1-profile-settings__search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="11" cy="11" r="6.6" stroke="currentColor" strokeWidth="1.75" />
          <path d="m16.2 16.2 4 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          className="ii1-profile-settings__search"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <div className="ii1-profile-settings__sections">
        {filteredSections.length === 0 ? (
          <p className="ii1-profile-settings__empty">No settings match your search.</p>
        ) : (
          filteredSections.map((section) => (
            <section key={section.id} className="ii1-profile-settings__group" aria-label={section.title}>
              <h2 className="ii1-profile-settings__group-title">{section.title}</h2>
              <div className="ii1-profile-settings__card">
                {section.rows.map((row) => (
                  <SettingsRowLink key={row.id} row={row} onSignOut={() => void signOut()} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </section>
  );
}
