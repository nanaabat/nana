import {
  careersRoles,
  type CareersLocation,
  type CareersRole,
  type CareersTeam,
} from "@/lib/careers/careers-content";

export function getCareersRole(slug: string): CareersRole | undefined {
  return careersRoles.find((role) => role.slug === slug);
}

export function formatRoleMeta(role: CareersRole): string {
  return [role.team, role.employmentType, role.locations.join("; ")].join(" · ");
}

export function filterCareersRoles(
  team: CareersTeam | "All teams",
  location: CareersLocation | "All locations",
): CareersRole[] {
  return careersRoles.filter((role) => {
    const teamOk = team === "All teams" || role.team === team;
    const locationOk = location === "All locations" || role.locations.includes(location);
    return teamOk && locationOk;
  });
}
