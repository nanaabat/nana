/** Directed social edge kinds stored in esi_social_edges. */
export const SOCIAL_EDGE_TYPES = ["following", "friend", "hater", "lover"] as const;
export type SocialEdgeType = (typeof SOCIAL_EDGE_TYPES)[number];

/** Stance edges are mutually exclusive per (from → to). */
export const SOCIAL_STANCE_TYPES = ["friend", "hater", "lover"] as const;
export type SocialStanceType = (typeof SOCIAL_STANCE_TYPES)[number];

export function isSocialEdgeType(value: string): value is SocialEdgeType {
  return (SOCIAL_EDGE_TYPES as readonly string[]).includes(value);
}

export function isSocialStanceType(value: string): value is SocialStanceType {
  return (SOCIAL_STANCE_TYPES as readonly string[]).includes(value);
}

/** How the viewer relates to a post author (stance wins over following-only). */
export type ViewerAuthorRelation = "none" | "following" | SocialStanceType;

export type SocialCounts = {
  friends: number;
  haters: number;
  lovers: number;
  /** Distinct people with incoming following OR stance. Public list allowed (no kind). */
  followers: number;
  following: number;
};

/** Public identity for following or followers lists. Never includes edge kind. */
export type FollowingUser = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

export type FollowerUser = FollowingUser;

/** Edge types whose member lists must never be returned by API. */
export const PRIVATE_MEMBER_LIST_TYPES = ["friend", "hater", "lover"] as const;

/**
 * Edge kinds that count toward the public Followers aggregate
 * (incoming following or any stance; distinct people).
 */
export const FOLLOWER_EDGE_TYPES = ["following", "friend", "hater", "lover"] as const;

/** Stance kinds still used for relation-lens overlays (subset of FOLLOWER_EDGE_TYPES). */
export const FOLLOWER_STANCE_TYPES = SOCIAL_STANCE_TYPES;

export type EngagementReceivedCounts = {
  likesReceived: number;
  savesReceived: number;
  repostsReceived: number;
  forksReceived: number;
};
