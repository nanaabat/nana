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
  following: number;
};

export type FollowingUser = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

/** Edge types whose member lists must never be returned by API. */
export const PRIVATE_MEMBER_LIST_TYPES = ["friend", "hater", "lover"] as const;
