/**
 * Field practices from how architects, engineers, and fashion teams talk
 * (McNeel / Rhino forums, CAD version-control blogs, fashion PLM / tech-pack tools).
 * Map into vault language. Never ship GitHub jargon in UI.
 */

export type FieldGapId =
  | "looking_diff"
  | "sheet_claim"
  | "seal_note"
  | "pull_first"
  | "fashion_tech_pack"
  | "engineer_clash"
  | "guest_share";

export type FieldPractice = {
  id: FieldGapId;
  craft: "architect" | "fashion" | "engineer" | "all";
  heard_as: string;
  we_call: string;
  product_hook: string;
};

/** Gaps studios still feel vs Dropbox / FINAL.3dm / blind Fold. */
export const FIELD_PRACTICES: FieldPractice[] = [
  {
    id: "looking_diff",
    craft: "architect",
    heard_as: "Need visual diff (green add / red remove), not a binary blob.",
    we_call: "Looking Diff",
    product_hook: "Chronicle Compare Looking between two Seals. Scrub stills; Land only when you mean to.",
  },
  {
    id: "sheet_claim",
    craft: "all",
    heard_as: "Dropbox overwrite when two people open the same .3dm / .rvt.",
    we_call: "Sheet Claim",
    product_hook: "Lane owns the tip. Claim shows who Seals this sheet. No silent overwrite of main.",
  },
  {
    id: "seal_note",
    craft: "all",
    heard_as: "Stop naming files FINAL_v3. Date + one line what changed.",
    we_call: "Seal note",
    product_hook: "Every Seal carries a short note (what changed). Chronicle readout shows it next to Download.",
  },
  {
    id: "pull_first",
    craft: "all",
    heard_as: "After merge, pull before the next edit or you fork from stale tip.",
    we_call: "Pull first",
    product_hook: "After Fold, Pinup shows Pull on that sheet before the next Seal.",
  },
  {
    id: "fashion_tech_pack",
    craft: "fashion",
    heard_as: "Tech pack, colorway, BOM stay tied to the look, not a random PDF in chat.",
    we_call: "Look pack Check",
    product_hook: "Fashion Office Hours Checks: look pack / color story / export ready before Fold.",
  },
  {
    id: "engineer_clash",
    craft: "engineer",
    heard_as: "Clash and format fails block handoff, same as CI red.",
    we_call: "Clash Check",
    product_hook: "Engineer Checks: clash / host Zip / format. Red blocks Fold until green or waived.",
  },
  {
    id: "guest_share",
    craft: "all",
    heard_as: "Client needs the board, not the whole People roster.",
    we_call: "Guest look",
    product_hook: "Viewer role or public Chronicle. People tab stays members-only.",
  },
];

export function fieldPracticesForCraft(
  craft: FieldPractice["craft"] | "architect" | "fashion" | "engineer_cad" | "engineer_docs" | "industrial" | "mixed"
): FieldPractice[] {
  const map: Record<string, FieldPractice["craft"]> = {
    architect: "architect",
    fashion: "fashion",
    engineer_cad: "engineer",
    engineer_docs: "engineer",
    industrial: "engineer",
    engineer: "engineer",
    mixed: "all",
    all: "all",
  };
  const want = map[craft] || "all";
  return FIELD_PRACTICES.filter((p) => p.craft === "all" || p.craft === want);
}

export function assertFieldPracticesReady(): { ok: boolean; missing: string[] } {
  const need: FieldGapId[] = [
    "looking_diff",
    "sheet_claim",
    "seal_note",
    "pull_first",
    "fashion_tech_pack",
    "engineer_clash",
    "guest_share",
  ];
  const have = new Set(FIELD_PRACTICES.map((p) => p.id));
  const missing = need.filter((id) => !have.has(id));
  return { ok: missing.length === 0, missing };
}

/** Suggested Checks rows by craft (short, workflow only). */
export function craftCheckNames(craft: "architect" | "fashion" | "engineer_cad" | "engineer_docs" | "mixed"): string[] {
  switch (craft) {
    case "architect":
      return ["Host Zip", "Looking Diff", "Seal note", "Sheet Claim"];
    case "fashion":
      return ["Look pack", "Color story", "Export ready", "Seal note"];
    case "engineer_cad":
      return ["Clash Check", "Host Zip", "Format", "Seal note"];
    case "engineer_docs":
      return ["Pages named", "Egress note", "Export PDF", "Seal note"];
    default:
      return ["Seal note", "Sheet Claim", "Pull first"];
  }
}

export const LOOKING_DIFF_COPY =
  "Looking Diff: pick A and B from moments or seals, optional color Changes map. Geometry stays until you Land.";

export const SHEET_CLAIM_COPY =
  "Sheet Claim: your lane tip. Teammates see who Seals this sheet. Main stays clean until Fold.";

export const SEAL_NOTE_COPY =
  "Seal note: date-friendly tip plus one line what changed. Never FINAL.3dm.";

export const PULL_FIRST_COPY =
  "Pull first after Fold. Pinup names the sheet tip before the next Seal.";
