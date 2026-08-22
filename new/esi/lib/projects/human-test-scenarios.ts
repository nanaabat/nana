/**
 * Human-test scenarios before live esi-test / multi-account QA.
 * Cast: A Owner · B C D E F Contributors (5 people, each own sheet + lane).
 * Optional G Viewer. Owner Folds. GOS lanes beat Dropbox file wars.
 */

import {
  CONTRIBUTOR_SHEETS,
  STUDIO_HUMANS,
  VIEWER_HUMAN,
  VS_DROPBOX_COPY,
  VS_DROPBOX_EXPECT,
  type StudioHuman,
  canProcessAction,
  sheetLaneForHuman,
} from "@/lib/projects/office-hours-board";

export type HumanScenarioId =
  | "S0_invite"
  | "S1_everyone_adds_files"
  | "S2_office_hours_happy"
  | "S3_contributor_crit"
  | "S4_owner_fold_cad"
  | "S5_owner_fold_file"
  | "S6_concurrent_lanes"
  | "S7_duplicate_open"
  | "S8_stale_main"
  | "S9_contributor_practice_fold"
  | "S10_pinup_progress"
  | "S11_viewer_watch"
  | "S12_revoke"
  | "S13_gos_versions"
  | "S14_vs_dropbox"
  | "S15_crit_open_only"
  | "S16_fold_leaves_oh"
  | "S17_chronicle_scrub"
  | "S18_pinup_wall"
  | "S19_line_working"
  | "S20_looking_diff"
  | "S21_sheet_claim"
  | "S22_fashion_look_pack"
  | "S23_engineer_clash"
  | "S24_pull_first"
  | "S25_vault_chronicle_parity"
  | "S26_download_tip_open_cad"
  | "S27_branch_scrub_now";

export type HumanScenario = {
  id: HumanScenarioId;
  title: string;
  actors: string[];
  given: string;
  steps: string[];
  expect: string[];
  surface: "desk" | "web" | "both";
};

/** One human's walk through a scenario (Owner + 5 Contributors = 6 per scenario). */
export type HumanPerspectiveTest = {
  scenario_id: HumanScenarioId;
  human: string;
  role: string;
  title: string;
  steps: string[];
  expect: string[];
  surface: "desk" | "web" | "both";
};

export const HUMAN_TEST_CAST: StudioHuman[] = STUDIO_HUMANS;

export const HUMAN_TEST_SCENARIOS: HumanScenario[] = [
  {
    id: "S0_invite",
    title: "Owner invites five Contributors",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "A creates vault on local / esi-test.",
    steps: [
      "A opens People → Invite",
      "Invite B C D E F each as Contributor",
      "Each accepts and opens the same vault_id",
    ],
    expect: [
      "All six see Sheets / Chronicle / Office Hours / Checks / Crit / Pinup",
      "B–F can Seal; only A commits Fold",
    ],
    surface: "both",
  },
  {
    id: "S1_everyone_adds_files",
    title: "Chinatown competition: architect, fashion, engineers each Seal a sheet + lane",
    actors: ["B", "C", "D", "E", "F"],
    given: "Vault linked for Chinatown competition submission.",
    steps: CONTRIBUTOR_SHEETS.map(
      (s) => `${s.human} (${s.label}) Seals ${s.sheet_key} on lane ${s.lane_key}`
    ),
    expect: [
      "Sheets list shows five sheets (architect + fashion + engineer)",
      "No Contributor overwrote main",
      "Each has a personal lane (branch)",
      VS_DROPBOX_COPY,
    ],
    surface: "desk",
  },
  {
    id: "S2_office_hours_happy",
    title: "B opens Office Hours (like a PR); teammates Crit; A Folds CAD",
    actors: ["A", "B", "C"],
    given: "B has a named Seal on chinatown-massing.3dm.",
    steps: [
      "B starts Office Hours titled Chinatown canopy entry",
      "C opens Thread Line and posts a Crit",
      "Checks show format gate (host required for .3dm)",
      "A Folds in Rhino / Zip",
      "Everyone Pulls chinatown-massing.3dm",
    ],
    expect: [
      "Office Hours list no longer shows Canopy (left like a merged PR)",
      "Pinup shows chinatown-massing.3dm folder + update on main",
      "Crit list no longer includes Folded Canopy",
      "Vault Line gets fold ping",
      "Same sheet tip for all (not five Dropbox copies)",
    ],
    surface: "both",
  },
  {
    id: "S3_contributor_crit",
    title: "Contributors Crit open Office Hours only",
    actors: ["B", "C", "E"],
    given: "C has open Office Hours on runway-look.ai; B's canopy already Folded.",
    steps: [
      "E opens Crit tab",
      "E sees C's open session, not B's Folded canopy",
      "E posts Crit on Thread Line",
      "C replies",
    ],
    expect: [
      "Crit targets open Office Hours only",
      "Folded sessions are on Pinup, not Crit list",
      "No Reviewer role required",
    ],
    surface: "web",
  },
  {
    id: "S4_owner_fold_cad",
    title: "Owner Fold CAD requires host",
    actors: ["A", "B"],
    given: "Open Office Hours on chinatown-massing.3dm.",
    steps: ["A tries Fold from web without Rhino Zip", "A completes Fold in Rhino"],
    expect: ["Web returns needs_host", "After host Fold, Pinup lists the session"],
    surface: "both",
  },
  {
    id: "S5_owner_fold_file",
    title: "Owner Fold Mode B file (.ai / .indd / .pdf)",
    actors: ["A", "C"],
    given: "C open Office Hours on runway-look.ai with named Seal.",
    steps: ["A confirms Fold to main", "C and B Pull runway-look.ai"],
    expect: ["No Rhino required", "Pinup folder runway-look.ai updates", "Same sheet_key, new tip"],
    surface: "both",
  },
  {
    id: "S6_concurrent_lanes",
    title: "Five Contributors open Office Hours at once (different sheets)",
    actors: ["B", "C", "D", "E", "F"],
    given: "Each has a named Seal on a different sheet + personal lane.",
    steps: ["Each starts Office Hours on their sheet+lane"],
    expect: [
      "Five open Office Hours",
      "No duplicate-open errors",
      "Checks tab lists all five",
      "No Dropbox-style overwrite of one shared file",
    ],
    surface: "web",
  },
  {
    id: "S7_duplicate_open",
    title: "Same sheet+lane cannot open twice",
    actors: ["B"],
    given: "B already has open Office Hours on chinatown-massing.3dm / studio-b.",
    steps: ["B tries Start Office Hours again without closing"],
    expect: ["Denied duplicate_open", "B can Seal again to advance tip"],
    surface: "both",
  },
  {
    id: "S8_stale_main",
    title: "Main moved blocks Fold until refresh",
    actors: ["A", "B"],
    given: "B Office Hours targeted old main tip; A Folded another session on same sheet first.",
    steps: ["Practice Fold and real Fold both see stale_main"],
    expect: ["stale_main / Land new main and Zip again", "Pinup only advances after re-base"],
    surface: "both",
  },
  {
    id: "S9_contributor_practice_fold",
    title: "Contributors practice Fold; only Owner commits",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Open Office Hours ready for Fold (Mode B .ai).",
    steps: [
      "B–F run Practice Fold (dry-run Checks / host)",
      "B tries commit Fold (must deny)",
      "A commits Fold to main",
    ],
    expect: [
      "Practice Fold ok for Contributors",
      "Commit Fold 403 for Contributors",
      "A commit Fold succeeds",
    ],
    surface: "web",
  },
  {
    id: "S10_pinup_progress",
    title: "Pinup holds Folded folders; open work stays on Office Hours",
    actors: ["A", "B", "C"],
    given: "At least one Folded session and open Office Hours.",
    steps: ["Open Pinup", "See Folded folders by sheet", "See Still open count", "Open Office Hours for open only"],
    expect: [
      "Folded grouped by sheet_key on Pinup",
      "Office Hours tab has zero Folded rows",
      "Still-open listed on Pinup with link to Office Hours",
    ],
    surface: "web",
  },
  {
    id: "S11_viewer_watch",
    title: "Viewer watches only (optional G)",
    actors: ["A", "G"],
    given: "A invites G as Viewer.",
    steps: ["G opens Chronicle and Pinup", "G tries Seal / Office Hours / Crit / Fold / Practice Fold"],
    expect: ["Read OK", "Seal / Office Hours / Crit / Fold / Practice Fold denied"],
    surface: "web",
  },
  {
    id: "S12_revoke",
    title: "Revoke a Contributor mid-session",
    actors: ["A", "D"],
    given: "D has open Office Hours.",
    steps: ["A removes D from People", "D refreshes vault"],
    expect: ["D cannot Seal or open Office Hours", "A can still Fold D's open session if desired"],
    surface: "both",
  },
  {
    id: "S13_gos_versions",
    title: "GOS + Desk + OOO builds align (GOS ≠ Desk)",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Each human uses the same GOS vault; Desk and EchoSetup are tooling around GOS.",
    steps: [
      "Confirm GOS moments/lanes/CAS contracts (CAD git)",
      "Confirm Desk ≥ collab floor (shell UI only)",
      "Confirm EchoSetup matches (OOO host GOS borrows)",
      "Owner invites only after stack OK",
    ],
    expect: [
      "GOS is CAD version control, not Desk",
      "Desk ≥ 0.7.12 for A–F (invite / hub)",
      "EchoSetup matches published version for Seal / host Fold",
      "Same vault_id for Owner + five Contributors",
    ],
    surface: "desk",
  },
  {
    id: "S14_vs_dropbox",
    title: "Studio feels better than Dropbox / OneDrive",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Same project; five different sheets; five personal lanes.",
    steps: [
      "Each Contributor Seals without renaming files (no FINAL_v3)",
      "Main stays stable until Owner Fold",
      "After Fold, teammates Pull one tip for that sheet",
      "Crit / Checks happen before Fold",
    ],
    expect: [...VS_DROPBOX_EXPECT],
    surface: "both",
  },
  {
    id: "S15_crit_open_only",
    title: "Crit lists only open Office Hours",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "One Folded canopy; four open craft sessions.",
    steps: [
      "Open Crit",
      "Confirm four open Thread Lines",
      "Confirm Folded canopy absent",
      "Post Crit on an open session",
    ],
    expect: [
      "Crit open count = open Office Hours count",
      "Folded not in Crit",
      "Thread Line posts on open session only",
    ],
    surface: "web",
  },
  {
    id: "S16_fold_leaves_oh",
    title: "Fold removes Office Hours row; Pinup gains it",
    actors: ["A", "F"],
    given: "F specs.pdf Office Hours all Checks green.",
    steps: [
      "A Folds specs.pdf",
      "Office Hours list loses Spec pack",
      "Pinup folders gain specs.pdf",
      "Checks workflow no longer lists Spec pack",
      "Crit open list loses Spec pack",
    ],
    expect: [
      "Office Hours open count decreases by 1",
      "Pinup folded count increases by 1",
      "Checks and Crit only show remaining open",
    ],
    surface: "both",
  },
  {
    id: "S17_chronicle_scrub",
    title: "Chronicle Time Machine: scrub Rhino create → PDF pages",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Vault has Rhino massing, fashion, structure, specs PDF.",
    steps: [
      "Open Chronicle display",
      "Scrub to Rhino create-sheet page",
      "Scrub through Extrude and Seal",
      "Scrub to fashion still, then PDF pages like a book",
      "Land / Pull only when intentional (not while scrubbing)",
    ],
    expect: [
      "Chronicle feels like a Time Machine display",
      "Pages include rhino_create then pdf",
      "Scrub does not change geometry until Land",
    ],
    surface: "both",
  },
  {
    id: "S18_pinup_wall",
    title: "Pinup feels like the studio wall after Fold",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Canopy Folded; craft sessions still open.",
    steps: [
      "Open Pinup wall",
      "See Folded canopy board by sheet",
      "Read Pull hint",
      "Note Still open for unfinished craft",
      "Crit happens on open OH, not on the Folded wall card",
    ],
    expect: [
      "Pinup = wall of Folded work",
      "Feels like real desk pinup, not a ticket list",
      "Open work stays on Office Hours / Crit",
    ],
    surface: "web",
  },
  {
    id: "S19_line_working",
    title: "Line works during Crit and Pinup",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Studio day with Crit marks and Pinup canopy.",
    steps: [
      "Open Vault Line room talk",
      "C Direct Lines D about Trace",
      "E posts Thread Line on structure OH",
      "Confirm Line stays available from People",
    ],
    expect: [
      "Vault Line messages deliver",
      "Direct Line 1:1 works",
      "Thread Line on open Office Hours works",
      "Line is talk; Crit is marks; Pinup is the wall",
    ],
    surface: "both",
  },
  {
    id: "S20_looking_diff",
    title: "Looking Diff between Seals (field: visual CAD diff)",
    actors: ["A", "B", "E"],
    given: "Two Seals on chinatown-massing. Forums want green/red visual change, not blob compare.",
    steps: [
      "Open Chronicle",
      "Scrub Seal tip A then Seal tip B",
      "Open Looking Diff / Compare Looking",
      "Confirm geometry unchanged until Land",
    ],
    expect: [
      "Looking Diff is visual stills",
      "No Land on scrub alone",
      "Architect and engineer CAD both can compare",
    ],
    surface: "both",
  },
  {
    id: "S21_sheet_claim",
    title: "Sheet Claim beats Dropbox overwrite",
    actors: ["B", "E"],
    given: "B and E both touch Rhino sheets. Field talk: lock or lanes so nobody clobber tip.",
    steps: [
      "B Seals on studio-b",
      "E Seals on studio-e",
      "Confirm Sheet Claim shows lane owner",
      "Main tip unchanged until Fold",
    ],
    expect: [
      "Lane tip is claim",
      "No silent main overwrite",
      "Better than shared Dropbox .3dm",
    ],
    surface: "desk",
  },
  {
    id: "S22_fashion_look_pack",
    title: "Fashion Look pack Check before Fold",
    actors: ["A", "C", "D"],
    given: "Fashion teams keep tech pack / colorway with the look (PLM talk).",
    steps: [
      "C opens Office Hours on runway-look.ai",
      "Checks show Look pack + Color story",
      "D Crit Trace on open OH",
      "A Folds only when Checks green",
    ],
    expect: [
      "Look pack is a Check row",
      "Crit stays on open OH",
      "Fold blocked while Look pack fails",
    ],
    surface: "web",
  },
  {
    id: "S23_engineer_clash",
    title: "Engineer Clash Check blocks Fold",
    actors: ["A", "E", "F"],
    given: "Structure clash / format fails (same pain as red CI in forums).",
    steps: [
      "E opens structure Office Hours",
      "Clash Check fails",
      "F notes egress on specs.pdf",
      "A cannot Fold until Clash green or waived",
    ],
    expect: [
      "Clash Check red blocks Fold",
      "Specs stay on engineer docs sheet",
      "Host Zip still required for CAD Fold",
    ],
    surface: "both",
  },
  {
    id: "S24_pull_first",
    title: "Pull first after Fold (field: stale tip)",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Canopy Folded to Pinup. Next Seal must Pull main tip first.",
    steps: [
      "Open Pinup wall",
      "Read Pull first on folded sheet",
      "B Pulls chinatown-massing.3dm",
      "Then Seal next change",
    ],
    expect: [
      "Pinup names Pull first",
      "Next Seal is not from stale tip",
      "Everyone sees same Pull ritual",
    ],
    surface: "both",
  },
  {
    id: "S25_vault_chronicle_parity",
    title: "Vault details Chronicle = Studio Time Machine (tryesi gate)",
    actors: ["A", "B", "C", "D", "E", "F"],
    given: "Same machine as Studio screenshot: bezel, filmstrip, scrub, Download tip, Open in CAD.",
    steps: [
      "Open /projects/{id}?tab=chronicle",
      "Confirm ChronicleMachineDisplay (not memory panel as primary)",
      "See Open in Studio",
      "Scrub filmstrip without Land",
      "Confirm vNN / NOW on tip",
    ],
    expect: [
      "Vault Chronicle matches Studio machine",
      "Open in Studio works",
      "No Land on scrub alone",
      "Gate before tryesi Promote",
    ],
    surface: "web",
  },
  {
    id: "S26_download_tip_open_cad",
    title: "Download exact tip + Open in CAD from vault Chronicle",
    actors: ["A", "B", "E"],
    given: "Tip CAD mirrored (canDownload). Screenshot actions: Download KL, Open in Rhino.",
    steps: [
      "Scrub to tip with Download enabled",
      "Download exact tip file",
      "Open in CAD / Rhino",
      "Confirm original extension",
    ],
    expect: [
      "Download uses tip file",
      "Open in CAD available when tip ready",
      "Same actions as Studio Chronicle",
    ],
    surface: "both",
  },
  {
    id: "S27_branch_scrub_now",
    title: "Branch tabs + scrub to NOW on vault Chronicle",
    actors: ["A", "B", "E"],
    given: "Branches like MAIN / TL MAIN. Tip shows NOW.",
    steps: [
      "Open vault Chronicle",
      "Switch branch tab if present",
      "Scrub to latest; see NOW",
      "Refresh; stay on tip after new Seal",
    ],
    expect: [
      "Branch tabs load frames",
      "NOW on live tip",
      "Refresh snaps to new Seal",
    ],
    surface: "web",
  },
];

export function humanScenarioById(id: HumanScenarioId): HumanScenario | undefined {
  return HUMAN_TEST_SCENARIOS.find((s) => s.id === id);
}

export function humanTestCastLine(): string {
  return HUMAN_TEST_CAST.map((h) => `${h.label}=${h.role}`).join(" · ");
}

export function humanTestViewerLine(): string {
  return `${VIEWER_HUMAN.label}=${VIEWER_HUMAN.role} (optional)`;
}

export function scenariosForSurface(surface: "desk" | "web" | "both"): HumanScenario[] {
  return HUMAN_TEST_SCENARIOS.filter((s) => s.surface === surface || s.surface === "both");
}

/**
 * Expand one scenario into six human tests (A Owner + B–F Contributors).
 */
export function expandScenarioToStudioHumans(scenario: HumanScenario): HumanPerspectiveTest[] {
  return STUDIO_HUMANS.map((human) => perspectiveForHuman(scenario, human));
}

/** @deprecated Use expandScenarioToStudioHumans */
export function expandScenarioToFiveHumans(scenario: HumanScenario): HumanPerspectiveTest[] {
  return expandScenarioToStudioHumans(scenario);
}

/** All scenarios × Owner + 5 Contributors. */
export function allStudioHumanTests(): HumanPerspectiveTest[] {
  return HUMAN_TEST_SCENARIOS.flatMap(expandScenarioToStudioHumans);
}

/** @deprecated Use allStudioHumanTests */
export function allFiveHumanTests(): HumanPerspectiveTest[] {
  return allStudioHumanTests();
}

function perspectiveForHuman(scenario: HumanScenario, human: StudioHuman): HumanPerspectiveTest {
  const h = human.label;
  const slot = sheetLaneForHuman(h);
  const canSeal = canProcessAction(human.role, "seal_lane");
  const canOh = canProcessAction(human.role, "open_office_hours");
  const canCrit = canProcessAction(human.role, "crit");
  const canFold = canProcessAction(human.role, "fold");
  const canPractice = canProcessAction(human.role, "practice_fold");
  const canInvite = canProcessAction(human.role, "invite");

  const base: HumanPerspectiveTest = {
    scenario_id: scenario.id,
    human: h,
    role: human.role,
    title: `${scenario.id} · ${h} (${human.role}) · ${scenario.title}`,
    steps: [],
    expect: [],
    surface: scenario.surface,
  };

  switch (scenario.id) {
    case "S0_invite":
      if (h === "A") {
        base.steps = ["Create vault", "Invite B C D E F as Contributor", "Confirm Desk/EchoSetup floor"];
        base.expect = ["Invites sent", "canInvite=true", "canFold=true"];
      } else {
        base.steps = ["Accept invite", "Open same vault_id", "Open Sheets"];
        base.expect = [
          `canSeal=${canSeal}`,
          `canOpenOfficeHours=${canOh}`,
          `canCommitFold=${canFold}`,
        ];
      }
      break;
    case "S1_everyone_adds_files":
      if (h === "A") {
        base.steps = ["Watch Sheets fill", "Do not overwrite teammate tips"];
        base.expect = ["Five contributor tips visible", "main protected"];
      } else if (slot) {
        base.steps = [`Seal ${slot.sheet_key} on lane ${slot.lane_key}`, "Confirm tip on Chronicle"];
        base.expect = ["Seal ok on named lane", "Cannot Seal silent main", "Lane is personal branch"];
      }
      break;
    case "S2_office_hours_happy":
      if (h === "A") {
        base.steps = ["Review Checks", "Fold in Rhino / Zip", "Open Pinup"];
        base.expect = ["Office Hours empty of Canopy", "Pinup folder chinatown-massing.3dm"];
      } else if (h === "B") {
        base.steps = ["Start Office Hours Chinatown canopy entry", "Wait for Crit", "After Fold open Pinup"];
        base.expect = ["Left Office Hours list", "Visible on Pinup"];
      } else if (h === "C") {
        base.steps = ["Open Crit / Thread Line", "Post Crit", "Pull after Fold"];
        base.expect = ["Crit visible while open", "After Fold Crit target gone"];
      } else {
        base.steps = ["Watch Vault Line / Pinup", "Pull chinatown-massing.3dm after Fold"];
        base.expect = ["Same tip after Pull", "Did not need to Fold"];
      }
      break;
    case "S3_contributor_crit":
      if (h === "C") {
        base.steps = ["Keep runway Office Hours open", "Reply to Crit"];
        base.expect = ["Thread Line works", "Session still open"];
      } else if (h === "E") {
        base.steps = ["Open Crit", "Skip Folded canopy", "Post on C Thread Line"];
        base.expect = ["Only open sessions listed"];
      } else if (h === "B") {
        base.steps = ["Confirm Folded canopy not on Crit"];
        base.expect = ["On Pinup instead"];
      } else {
        base.steps = ["Read Crit list"];
        base.expect = [`canCrit=${canCrit}`];
      }
      break;
    case "S4_owner_fold_cad":
      if (h === "A") {
        base.steps = ["Try web Fold", "Complete Rhino Zip Fold"];
        base.expect = ["needs_host then Folded"];
      } else if (h === "B") {
        base.steps = ["Practice Fold on .3dm", "Wait for Owner host Fold"];
        base.expect = ["Practice needs_host=true", "Commit Fold denied"];
      } else {
        base.steps = ["Practice Fold (optional)", "Pull after A Folds"];
        base.expect = [`practiceFold=${canPractice}`, `commitFold=${canFold}`];
      }
      break;
    case "S5_owner_fold_file":
      if (h === "A") {
        base.steps = ["Confirm Mode B Fold on runway-look.ai"];
        base.expect = ["Folded without Rhino"];
      } else if (h === "C") {
        base.steps = ["Practice Fold first", "Pull after Owner Fold"];
        base.expect = ["Practice clear", "Commit denied until A Folds"];
      } else {
        base.steps = ["Pull runway-look.ai after Fold"];
        base.expect = ["Same sheet_key new tip"];
      }
      break;
    case "S6_concurrent_lanes":
      if (h === "A") {
        base.steps = ["Open Checks tab", "Count five open Office Hours"];
        base.expect = ["Five sessions listed"];
      } else if (slot) {
        base.steps = [`Start Office Hours on ${slot.sheet_key} / ${slot.lane_key}`];
        base.expect = ["Open ok", "No collision with other sheets"];
      }
      break;
    case "S7_duplicate_open":
      if (h === "B") {
        base.steps = ["Try second Office Hours on same sheet+lane"];
        base.expect = ["duplicate_open denied"];
      } else {
        base.steps = ["Confirm own sheet still openable"];
        base.expect = ["Other lanes unaffected"];
      }
      break;
    case "S8_stale_main":
      if (h === "A") {
        base.steps = ["Fold another session first", "See stale on older Office Hours"];
        base.expect = ["stale_main on second Fold"];
      } else if (h === "B") {
        base.steps = ["Practice Fold on stale session"];
        base.expect = ["Practice blocked_reason=stale_main"];
      } else {
        base.steps = ["Observe Pinup does not advance for stale session"];
        base.expect = ["No false Folded row"];
      }
      break;
    case "S9_contributor_practice_fold":
      if (h === "A") {
        base.steps = ["Run Practice Fold", "Commit Fold to main"];
        base.expect = ["Practice ok", "Commit ok"];
      } else {
        base.steps = ["Run Practice Fold", "Attempt commit Fold"];
        base.expect = ["Practice ok", "Commit denied"];
      }
      break;
    case "S10_pinup_progress":
      base.steps = ["Open Pinup", "Read Folded folders", "Note Still open"];
      base.expect = ["Folders by sheet_key", "No Folded rows on Office Hours"];
      break;
    case "S11_viewer_watch":
      if (h === "A") {
        base.steps = ["Invite G as Viewer"];
        base.expect = ["Invite ok"];
      } else {
        base.steps = ["Confirm Contributors still full access"];
        base.expect = ["Viewer path is separate from A–F cast"];
      }
      break;
    case "S12_revoke":
      if (h === "A") {
        base.steps = ["Remove D", "Optionally Fold D's open Office Hours"];
        base.expect = ["D gone", "Fold still allowed for Owner"];
      } else if (h === "D") {
        base.steps = ["Refresh after revoke"];
        base.expect = ["Seal denied", "Office Hours denied"];
      } else {
        base.steps = ["Continue work on own sheets"];
        base.expect = ["Unaffected"];
      }
      break;
    case "S13_gos_versions":
      base.steps = [
        "Confirm GOS vault (Seal / lanes / tips) is the CAD git",
        "Confirm Desk shell ≥ collab floor (not GOS itself)",
        "Confirm EchoSetup / OOO host matches for Seal",
        canInvite ? "Invite only if GOS+Desk+OOO OK" : "Report stack mismatch to Owner",
      ];
      base.expect = [
        "GOS ≠ Desk",
        "Same GOS vault_id for Owner and five Contributors",
        "EchoSetup mismatch blocks Rhino Seal / host Fold",
      ];
      break;
    case "S14_vs_dropbox":
      if (h === "A") {
        base.steps = [
          "Invite five Contributors to one vault",
          "Fold only after Checks / Crit",
          "Confirm main tips are exact Seals (not synced folder copies)",
        ];
        base.expect = [...VS_DROPBOX_EXPECT];
      } else if (slot) {
        base.steps = [
          `Work on ${slot.sheet_key} on lane ${slot.lane_key} (${slot.label})`,
          "Never rename to FINAL_v3 for sync safety",
          "Pull after Owner Fold for one tip",
        ];
        base.expect = [
          "Personal lane isolates work",
          "No Dropbox overwrite of teammate file",
          VS_DROPBOX_COPY,
        ];
      }
      break;
    case "S15_crit_open_only":
      if (h === "A") {
        base.steps = ["Open Crit", "Count open Thread Lines", "Confirm Folded absent"];
        base.expect = ["Crit open = Office Hours open"];
      } else {
        base.steps = ["Open Crit", "Post only if own session open"];
        base.expect = ["Folded not listed", `canCrit=${canCrit}`];
      }
      break;
    case "S16_fold_leaves_oh":
      if (h === "A") {
        base.steps = [
          "Fold specs.pdf",
          "Confirm Office Hours lost Spec pack",
          "Confirm Pinup gained specs.pdf",
          "Confirm Checks / Crit dropped Spec pack",
        ];
        base.expect = ["OH count -1", "Pinup +1", "Checks/Crit open-only"];
      } else if (h === "F") {
        base.steps = ["Watch Spec pack leave Office Hours", "Open Pinup for folder"];
        base.expect = ["Gone from OH", "On Pinup"];
      } else {
        base.steps = ["Refresh Office Hours", "Refresh Crit"];
        base.expect = ["Spec pack absent from open lists"];
      }
      break;
    case "S17_chronicle_scrub":
      base.steps = [
        "Open Chronicle Time Machine display",
        "Scrub to Rhino create sheet",
        "Scrub to PDF pages",
        h === "B" || h === "E" ? "Confirm own Rhino pages in reel" : "Watch craft pages pass",
      ];
      base.expect = [
        "Scrub like pages",
        "Rhino create before PDF",
        "Display only until Land",
      ];
      break;
    case "S18_pinup_wall":
      base.steps = ["Open Pinup wall", "Find canopy board", "Read Pull hint"];
      base.expect = ["Wall of Folded boards", "Still open separate", "Feels like desk pinup"];
      break;
    case "S19_line_working":
      if (h === "A") {
        base.steps = ["Post on Vault Line", "Open Crit wall", "Keep Line open"];
        base.expect = ["Vault Line ok", "Line ≠ Crit marks"];
      } else if (h === "C") {
        base.steps = ["Direct Line to D", "Trace on runway OH"];
        base.expect = ["Direct Line ok", "Thread Line for Crit"];
      } else if (h === "E") {
        base.steps = ["Thread Line on structure OH", "Read Vault Line"];
        base.expect = ["Thread Line ok"];
      } else {
        base.steps = ["Read Vault Line", "Reply once"];
        base.expect = ["Line working"];
      }
      break;
    case "S20_looking_diff":
      base.steps = ["Open Chronicle", "Scrub two Seals", "Looking Diff", "No Land yet"];
      base.expect = ["Visual compare", "Geometry locked until Land"];
      break;
    case "S21_sheet_claim":
      base.steps =
        h === "B" || h === "E"
          ? ["Seal on own lane", "Confirm Sheet Claim", "Main untouched"]
          : ["Watch Sheet Claim on Rhino sheets"];
      base.expect = ["Lane claim", "No Dropbox clobber"];
      break;
    case "S22_fashion_look_pack":
      if (h === "C" || h === "D") {
        base.steps = ["Open fashion OH", "See Look pack Check", "Crit Trace"];
        base.expect = ["Look pack Check", "Open Crit only"];
      } else if (h === "A") {
        base.steps = ["Wait for Look pack green", "Fold"];
        base.expect = ["Fold after Checks"];
      } else {
        base.steps = ["Watch fashion Checks"];
        base.expect = ["Look pack visible"];
      }
      break;
    case "S23_engineer_clash":
      if (h === "E") {
        base.steps = ["Open structure OH", "Clash Check fail", "Fix or waive"];
        base.expect = ["Clash blocks Fold"];
      } else if (h === "F") {
        base.steps = ["Note egress on specs", "Watch Clash"];
        base.expect = ["Docs + CAD Checks"];
      } else if (h === "A") {
        base.steps = ["Cannot Fold while Clash red"];
        base.expect = ["Owner blocked by Checks"];
      } else {
        base.steps = ["Read Clash status"];
        base.expect = ["Clash visible"];
      }
      break;
    case "S24_pull_first":
      base.steps = ["Open Pinup", "Read Pull first", h === "B" ? "Pull massing tip" : "Confirm Pull ritual"];
      base.expect = ["Pull before next Seal", "No stale tip"];
      break;
    case "S25_vault_chronicle_parity":
      base.steps = [
        "Open vault Chronicle tab",
        "Confirm Time Machine machine",
        "Open in Studio",
        "Scrub without Land",
      ];
      base.expect = ["Same as Studio Chronicle", "tryesi gate"];
      break;
    case "S26_download_tip_open_cad":
      base.steps =
        h === "A" || h === "B" || h === "E"
          ? ["Scrub to tip", "Download exact tip", "Open in CAD"]
          : ["Watch Download / Open in CAD on tip"];
      base.expect = ["Download tip", "Open in CAD"];
      break;
    case "S27_branch_scrub_now":
      base.steps = ["Branch tabs", "Scrub to NOW", "Refresh after Seal"];
      base.expect = ["NOW on tip", "Refresh snaps"];
      break;
    default:
      base.steps = scenario.steps;
      base.expect = scenario.expect;
  }

  return base;
}

export function countStudioHumanTests(): number {
  return allStudioHumanTests().length;
}

/** @deprecated Use countStudioHumanTests */
export function countFiveHumanTests(): number {
  return countStudioHumanTests();
}
