export const MEET_DOUD_TEAM_SIZES = ["Just me", "2 to 5", "6 to 20", "21 or more"] as const;
export const MEET_DOUD_FOUND_US = ["A friend", "School", "Search", "Social", "Somewhere else"] as const;

export type MeetDoudTeamSize = (typeof MEET_DOUD_TEAM_SIZES)[number];
export type MeetDoudFoundUs = (typeof MEET_DOUD_FOUND_US)[number];

export function isMeetDoudTeamSize(value: string): value is MeetDoudTeamSize {
  return (MEET_DOUD_TEAM_SIZES as readonly string[]).includes(value);
}

export function isMeetDoudFoundUs(value: string): value is MeetDoudFoundUs {
  return (MEET_DOUD_FOUND_US as readonly string[]).includes(value);
}
