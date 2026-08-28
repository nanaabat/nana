import { isPlaceholderProfileHandle } from "@/lib/utils/slug";
import type { EsiProfileState, ProfileMoment, PublicProfile, PrivateProfile } from "@/types/profile";

const STORAGE_KEY = "esi.profile.v1";

export const DEFAULT_PUBLIC_PROFILE: PublicProfile = {
  handle: "",
  displayName: "",
  bio: "",
  tagline: "",
};

const LEGACY_SEEDED_BIO =
  "Design time machine. Every save, every moment vaults, commits, and the real work behind them.";
const LEGACY_SEEDED_TAGLINE = "Live builds · real moments · public portfolio";

/** Drop canned seed copy so profiles stay blank until the person writes their own. */
export function blankSeededProfileCopy(value: string): string {
  const trimmed = value.trim();
  if (trimmed === LEGACY_SEEDED_BIO || trimmed === LEGACY_SEEDED_TAGLINE) return "";
  return value;
}

export const DEFAULT_PRIVATE_PROFILE: PrivateProfile = {
  studioNote: "Behind the scenes: pair folders, link vaults, and build your Chronicle.",
  defaultVaultVisibility: "private",
  pulsePublic: false,
};

function safeParse(raw: string | null): EsiProfileState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as EsiProfileState;
    if (!data.public || !data.private || !Array.isArray(data.moments)) return null;
    return data;
  } catch {
    return null;
  }
}

function resolvePublicProfile(
  profile: PublicProfile,
  fallbackHandle: string,
  fallbackName: string
): PublicProfile {
  return {
    ...profile,
    handle: isPlaceholderProfileHandle(profile.handle) ? fallbackHandle : profile.handle,
    displayName:
      !profile.displayName || profile.displayName === "You"
        ? fallbackName || profile.displayName
        : profile.displayName,
    bio: blankSeededProfileCopy(profile.bio),
    tagline: blankSeededProfileCopy(profile.tagline),
  };
}

export function loadProfileState(fallbackHandle = "", fallbackName = ""): EsiProfileState {
  if (typeof window === "undefined") {
    return {
      public: { ...DEFAULT_PUBLIC_PROFILE, handle: fallbackHandle, displayName: fallbackName },
      private: DEFAULT_PRIVATE_PROFILE,
      moments: [],
    };
  }
  const stored = safeParse(localStorage.getItem(STORAGE_KEY));
  if (!stored) {
    return {
      public: {
        ...DEFAULT_PUBLIC_PROFILE,
        handle: fallbackHandle,
        displayName: fallbackName,
      },
      private: DEFAULT_PRIVATE_PROFILE,
      moments: [],
    };
  }
  return {
    ...stored,
    public: resolvePublicProfile(
      { ...DEFAULT_PUBLIC_PROFILE, ...stored.public },
      fallbackHandle,
      fallbackName
    ),
    private: { ...DEFAULT_PRIVATE_PROFILE, ...stored.private },
  };
}

export function saveProfileState(state: EsiProfileState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function addMoment(state: EsiProfileState, moment: ProfileMoment): EsiProfileState {
  const next = { ...state, moments: [moment, ...state.moments] };
  saveProfileState(next);
  return next;
}

export function updatePublicProfile(state: EsiProfileState, patch: Partial<PublicProfile>): EsiProfileState {
  const next = { ...state, public: { ...state.public, ...patch } };
  saveProfileState(next);
  return next;
}

export function updatePrivateProfile(state: EsiProfileState, patch: Partial<PrivateProfile>): EsiProfileState {
  const next = { ...state, private: { ...state.private, ...patch } };
  saveProfileState(next);
  return next;
}

export function removeMoment(state: EsiProfileState, id: string): EsiProfileState {
  const next = { ...state, moments: state.moments.filter((m) => m.id !== id) };
  saveProfileState(next);
  return next;
}
