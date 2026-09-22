/** Stroke icons for vault Chronicle / desk actions (matches Ii1ActionIcons weight). */

import type { ReactNode } from "react";

const SIZE = 22;

function VaultIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill="none" aria-hidden>
      {children}
    </svg>
  );
}

export function VaultLookingDiffIcon() {
  return (
    <VaultIcon>
      <rect x="3" y="5" width="8" height="14" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <rect x="13" y="5" width="8" height="14" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
    </VaultIcon>
  );
}

/** Color map: green add / red remove between two stills. */
export function VaultColorDiffIcon() {
  return (
    <VaultIcon>
      <rect x="3" y="5" width="8" height="14" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <rect x="13" y="5" width="8" height="14" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M5.2 12h3.6M15.2 9.5h3.6M15.2 14.5h3.6" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
    </VaultIcon>
  );
}

export function VaultOpenMomentIcon() {
  return (
    <VaultIcon>
      <path
        d="M14 3h7v7M10 14 21 3M5 7h4v12H5z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultRefreshIcon() {
  return (
    <VaultIcon>
      <path
        d="M20 12a8 8 0 1 1-2.2-5.5M20 4v5h-5"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultDownloadIcon() {
  return (
    <VaultIcon>
      <path
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultOpenCadIcon() {
  return (
    <VaultIcon>
      <path
        d="M4 7.5 12 3l8 4.5V16.5L12 21l-8-4.5z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M12 12v9M4 7.5 12 12l8-4.5 8 4.5" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
    </VaultIcon>
  );
}

export function VaultChronicleIcon() {
  return (
    <VaultIcon>
      <path
        d="M4 6h16M4 12h10M4 18h14"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </VaultIcon>
  );
}

export function VaultAskIcon() {
  return (
    <VaultIcon>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M9.5 9.2a2.6 2.6 0 0 1 4.6 1.3c0 1.6-2.1 2-2.1 3.5"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <circle cx="12" cy="17.2" r="0.85" fill="currentColor" />
    </VaultIcon>
  );
}

export function VaultPostIcon() {
  return (
    <VaultIcon>
      <path
        d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultLineIcon() {
  return (
    <VaultIcon>
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4 3.2V16H7.5A2.5 2.5 0 0 1 5 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultInviteIcon() {
  return (
    <VaultIcon>
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M3 19c0-3.3 2.7-5 6-5s6 1.7 6 5M19 8v6M16 11h6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultCloneIcon() {
  return (
    <VaultIcon>
      <rect x="8" y="8" width="12" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M4 16V6a2 2 0 0 1 2-2h10"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}

export function VaultSealsIcon() {
  return (
    <VaultIcon>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.55" />
    </VaultIcon>
  );
}

export function VaultReelIcon() {
  return (
    <VaultIcon>
      <rect x="6" y="3.5" width="12" height="17" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M9.5 9.5v5l4.5-2.5-4.5-2.5Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </VaultIcon>
  );
}
