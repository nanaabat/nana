/**
 * Collab stack versions for human tests.
 *
 * GOS ≠ Desk.
 * - GOS (Geometry Object Store) = CAD version control (like git for CAD):
 *   Seal, lanes, tips, materialize, Office Hours heads. Laws in ooo/docs/gos-*.
 * - OOO / Echo = host engine GOS borrows from (Rhino EchoSetup, Core Land/history).
 * - Desk = ESI desktop shell (invite, Vault Line, vault hub UI). Not the GOS store.
 * - Web = same vault product in the browser.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import {
  GOS_HASH_ALGO,
  GOS_LANE_MAIN,
  GOS_MODE_HOST_DELTA,
  GOS_MODE_SHEET_FILE,
} from "@/lib/gos/types";

/** Desk invite / Vault Line floor (renderer COLLAB_MIN_VERSION). */
export const DESK_COLLAB_MIN = "0.7.12";

/** Fallback if package.json cannot be read (keep in sync with new/desktop/package.json). */
export const DESK_PACKAGE_FALLBACK = "0.7.93";

/** OOO Core / Echo protocol workspace version (ooo/Cargo.toml). */
export const OOO_CORE_PROTOCOL = "0.1.0";

/** GOS CLI package version (packages/gos-cli). Client for GOS Seal/pull. */
export const GOS_CLI_VERSION = "0.1.0";

export const GOS_PRODUCT_COPY =
  "GOS is the Geometry Operating System on OOO: Seal geometry, source files, sheet history. TEROS runs lanes and Fold on top.";

export const TEROS_PRODUCT_COPY_LAYER =
  "TEROS (TV) is versioning for geometry and code: Paths, Current, Office Hours, Fold. T(git) + ER(Operating) + OS(GOS).";

export const DESK_PRODUCT_COPY =
  "Desk is the ESI desktop app (vault hub, invite, Vault Line). Desk talks to GOS and OOO; Desk is not GOS.";

export const OOO_PRODUCT_COPY =
  "OOO / EchoSetup is the CAD host path (Rhino). GOS Seals and host Fold Zip ride on OOO so Contributors and Owner Land the same tips.";

export type StackSurface = "gos" | "desk" | "ooo_echo" | "gos_cli" | "web";

export type CollabSurfaceVersion = {
  surface: StackSurface;
  required: string;
  current: string;
  owner_needs: boolean;
  contributor_needs: boolean;
  note: string;
};

function readJsonVersion(absPath: string, fallback: string): string {
  try {
    const raw = readFileSync(absPath, "utf8");
    const v = String((JSON.parse(raw) as { version?: string }).version || "").trim();
    return v || fallback;
  } catch {
    return fallback;
  }
}

/** Resolve from repo when cwd is new/esi (human-test / vitest). */
export function readDeskPackageVersion(esiRoot = process.cwd()): string {
  return readJsonVersion(join(esiRoot, "new", "desktop", "package.json"), DESK_PACKAGE_FALLBACK);
}

export function readGosCliPackageVersion(esiRoot = process.cwd()): string {
  return readJsonVersion(join(esiRoot, "packages", "gos-cli", "package.json"), GOS_CLI_VERSION);
}

export function collabStackVersionMatrix(esiRoot = process.cwd()): CollabSurfaceVersion[] {
  const deskCurrent = readDeskPackageVersion(esiRoot);
  const gosCliCurrent = readGosCliPackageVersion(esiRoot);
  return [
    {
      surface: "gos",
      required: "moments+lanes+CAS",
      current: `${GOS_HASH_ALGO} · lane ${GOS_LANE_MAIN} · ${GOS_MODE_SHEET_FILE}/${GOS_MODE_HOST_DELTA}`,
      owner_needs: true,
      contributor_needs: true,
      note: GOS_PRODUCT_COPY,
    },
    {
      surface: "desk",
      required: DESK_COLLAB_MIN,
      current: deskCurrent,
      owner_needs: true,
      contributor_needs: true,
      note: DESK_PRODUCT_COPY,
    },
    {
      surface: "ooo_echo",
      required: ECHO_SETUP_VERSION,
      current: ECHO_SETUP_VERSION,
      owner_needs: true,
      contributor_needs: true,
      note: OOO_PRODUCT_COPY,
    },
    {
      surface: "gos_cli",
      required: GOS_CLI_VERSION,
      current: gosCliCurrent,
      owner_needs: false,
      contributor_needs: false,
      note: "Optional GOS CLI client. Desk/Echo can Seal without CLI.",
    },
    {
      surface: "web",
      required: "office-hours+pinup APIs",
      current: "aligned",
      owner_needs: true,
      contributor_needs: true,
      note: "Web Office Hours / Checks / Crit / Pinup use the same GOS heads as Desk.",
    },
  ];
}

/** @deprecated Use collabStackVersionMatrix. Kept for older imports. */
export function gosCollabVersionMatrix(esiRoot = process.cwd()): CollabSurfaceVersion[] {
  return collabStackVersionMatrix(esiRoot);
}

export function semverGte(actual: string, minimum: string): boolean {
  const a = parseSemver(actual);
  const b = parseSemver(minimum);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return true;
}

function parseSemver(raw: string): [number, number, number] | null {
  const m = String(raw || "")
    .trim()
    .match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function deskCollabVersionOk(deskVersion: string | null | undefined): boolean {
  return semverGte(String(deskVersion || ""), DESK_COLLAB_MIN);
}

export type TeamStackCheck = {
  ok: boolean;
  problems: string[];
  gos_ok: boolean;
  desk_ok: boolean;
  ooo_ok: boolean;
};

/** Human-test build gate: GOS contracts + Desk floor + EchoSetup match. */
export function teamStackAlignedForHumanTest(params: {
  deskVersion: string;
  echoSetupVersion: string;
  esiRoot?: string;
}): TeamStackCheck {
  const problems: string[] = [];
  const gos_ok =
    GOS_HASH_ALGO === "sha256" &&
    GOS_LANE_MAIN === "main" &&
    Boolean(GOS_MODE_SHEET_FILE && GOS_MODE_HOST_DELTA);
  if (!gos_ok) problems.push("GOS core contracts missing (hash / main lane / modes).");

  const desk_ok = deskCollabVersionOk(params.deskVersion);
  if (!desk_ok) {
    problems.push(`Desk ${params.deskVersion} < ${DESK_COLLAB_MIN} (shell only; not GOS).`);
  }

  const ooo_ok = String(params.echoSetupVersion || "").trim() === ECHO_SETUP_VERSION;
  if (!ooo_ok) {
    problems.push(
      `EchoSetup ${params.echoSetupVersion || "missing"} ≠ ${ECHO_SETUP_VERSION} (OOO host for GOS Seal / Fold).`
    );
  }

  const gosCli = readGosCliPackageVersion(params.esiRoot || process.cwd());
  if (gosCli !== GOS_CLI_VERSION) {
    problems.push(`GOS CLI package ${gosCli} ≠ ${GOS_CLI_VERSION}.`);
  }

  return {
    ok: problems.length === 0,
    problems,
    gos_ok,
    desk_ok,
    ooo_ok,
  };
}

/** @deprecated Use teamStackAlignedForHumanTest */
export function gosVersionsAlignedForTeam(params: {
  deskVersion: string;
  echoSetupVersion: string;
}): { ok: boolean; problems: string[] } {
  const r = teamStackAlignedForHumanTest(params);
  return { ok: r.ok, problems: r.problems };
}

export const GOS_COLLAB_DESK_MIN = DESK_COLLAB_MIN;
export const GOS_COLLAB_DESK_CURRENT = DESK_PACKAGE_FALLBACK;
export const GOS_OOO_CORE_PROTOCOL = OOO_CORE_PROTOCOL;

export const GOS_VERSION_OWNER_COPY =
  "Owner: GOS vault ready, Desk ≥ collab floor, EchoSetup matches before inviting Contributors.";

export const GOS_VERSION_CONTRIBUTOR_COPY =
  "Contributors: same GOS vault_id, Desk floor for UI, EchoSetup for Rhino Seal. GOS is the CAD git; Desk is only the shell.";
