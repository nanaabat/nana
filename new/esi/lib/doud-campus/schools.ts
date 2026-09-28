export type DoudCampusTownId = "boston" | "new_york" | "pioneer_valley" | "other";

export type DoudCampusSchool = {
  id: string;
  name: string;
  town: DoudCampusTownId;
  cap: number;
};

export const DOUD_CAMPUS_TOWNS: { id: DoudCampusTownId; label: string }[] = [
  { id: "boston", label: "Boston" },
  { id: "new_york", label: "New York" },
  { id: "pioneer_valley", label: "Pioneer Valley" },
  { id: "other", label: "Other" },
];

/** Soft signup caps. Not shown on the public form. Hampshire is omitted. Columbia is GSAPP only. */
export const DOUD_CAMPUS_SCHOOLS: DoudCampusSchool[] = [
  { id: "harvard", name: "Harvard", town: "boston", cap: 100 },
  { id: "northeastern", name: "Northeastern", town: "boston", cap: 100 },
  { id: "massart", name: "MassArt", town: "boston", cap: 80 },
  { id: "wentworth", name: "Wentworth", town: "boston", cap: 100 },
  { id: "mit", name: "MIT", town: "boston", cap: 100 },
  { id: "bac", name: "Boston Architectural College (BAC)", town: "boston", cap: 80 },
  { id: "umass_boston", name: "UMass Boston", town: "boston", cap: 40 },
  { id: "bu", name: "BU", town: "boston", cap: 30 },
  { id: "pratt", name: "Pratt", town: "new_york", cap: 150 },
  { id: "gsapp", name: "Columbia GSAPP", town: "new_york", cap: 80 },
  { id: "nyu", name: "NYU", town: "new_york", cap: 80 },
  { id: "parsons", name: "Parsons", town: "new_york", cap: 120 },
  { id: "spitzer", name: "Spitzer (CCNY)", town: "new_york", cap: 80 },
  { id: "cooper", name: "Cooper Union", town: "new_york", cap: 50 },
  { id: "barnard", name: "Barnard", town: "new_york", cap: 30 },
  { id: "umass_amherst", name: "UMass Amherst", town: "pioneer_valley", cap: 80 },
  { id: "mount_holyoke", name: "Mount Holyoke", town: "pioneer_valley", cap: 25 },
  { id: "smith", name: "Smith", town: "pioneer_valley", cap: 20 },
  { id: "amherst", name: "Amherst", town: "pioneer_valley", cap: 15 },
  { id: "other", name: "Other", town: "other", cap: 80 },
];

const SCHOOL_BY_ID = new Map(DOUD_CAMPUS_SCHOOLS.map((school) => [school.id, school]));

export function schoolById(id: string): DoudCampusSchool | null {
  return SCHOOL_BY_ID.get(id) ?? null;
}

export function schoolsInTown(town: DoudCampusTownId): DoudCampusSchool[] {
  return DOUD_CAMPUS_SCHOOLS.filter((school) => school.town === town);
}

export function townLabel(town: DoudCampusTownId): string {
  return DOUD_CAMPUS_TOWNS.find((item) => item.id === town)?.label ?? town;
}
