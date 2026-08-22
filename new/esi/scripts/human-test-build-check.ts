/**
 * Human-test build check: GOS (CAD git) ≠ Desk; 1 Owner + 5 Contributors;
 * different sheets + personal lanes; better than Dropbox / OneDrive.
 *
 * From new/esi:
 *   npx tsx scripts/human-test-build-check.ts
 *   npx vitest run tests/unit/vault-five-humans-process.test.ts
 */

import {
  DESK_COLLAB_MIN,
  DESK_PRODUCT_COPY,
  GOS_PRODUCT_COPY,
  OOO_PRODUCT_COPY,
  collabStackVersionMatrix,
  readDeskPackageVersion,
  teamStackAlignedForHumanTest,
} from "../lib/projects/gos-collab-versions";
import {
  HUMAN_TEST_SCENARIOS,
  allStudioHumanTests,
  countStudioHumanTests,
  expandScenarioToStudioHumans,
  humanTestCastLine,
} from "../lib/projects/human-test-scenarios";
import {
  CONTRIBUTOR_SHEETS,
  VS_DROPBOX_COPY,
  simulateStudioHappyPath,
} from "../lib/projects/office-hours-board";
import { ECHO_SETUP_VERSION } from "../lib/rhino/echo-setup-version";

function line(msg: string) {
  process.stdout.write(`${msg}\n`);
}

function main() {
  let failed = 0;

  line("=== Human test · studio build check ===");
  line("");
  line("Stack (do not confuse):");
  line(`  GOS:  ${GOS_PRODUCT_COPY}`);
  line(`  Desk: ${DESK_PRODUCT_COPY}`);
  line(`  OOO:  ${OOO_PRODUCT_COPY}`);
  line("");
  line(`Cast: ${humanTestCastLine()}`);
  line(`  ${VS_DROPBOX_COPY}`);
  line("");
  line("-- contributor sheets (personal lanes) --");
  for (const s of CONTRIBUTOR_SHEETS) {
    line(`  ${s.human}: ${s.sheet_key} · lane ${s.lane_key}`);
  }

  line("");
  line("-- builds --");
  for (const row of collabStackVersionMatrix()) {
    line(`  [${row.surface}] need=${row.required} · now=${row.current}`);
  }

  const desk = readDeskPackageVersion();
  const stack = teamStackAlignedForHumanTest({
    deskVersion: desk,
    echoSetupVersion: ECHO_SETUP_VERSION,
  });
  line("");
  line(
    `  Desk ${desk} ≥ ${DESK_COLLAB_MIN}: ${stack.desk_ok ? "ok" : "FAIL"} (shell, not GOS)`
  );
  line(`  GOS contracts: ${stack.gos_ok ? "ok" : "FAIL"}`);
  line(`  EchoSetup ${ECHO_SETUP_VERSION}: ${stack.ooo_ok ? "ok" : "FAIL"}`);
  if (!stack.ok) {
    failed += 1;
    for (const p of stack.problems) line(`  ! ${p}`);
  }

  line("");
  line("-- happy path (1 Owner + 5 Contributors) --");
  try {
    const sim = simulateStudioHappyPath();
    line(`  steps=${sim.steps.length} · sheets=${sim.sheets.length} · pinup folders=${sim.folders.length}`);
    line(`  open Office Hours=${sim.board.office_hours.length} · Folded=${sim.board.pinup.length}`);
  } catch (e) {
    failed += 1;
    line(`  FAIL ${e instanceof Error ? e.message : e}`);
  }

  line("");
  line(`-- scenarios × 6 humans = ${countStudioHumanTests()} --`);
  for (const scenario of HUMAN_TEST_SCENARIOS) {
    const six = expandScenarioToStudioHumans(scenario);
    if (six.length !== 6) {
      failed += 1;
      line(`  FAIL ${scenario.id} expanded to ${six.length}`);
      continue;
    }
    line(`  ${scenario.id}: ${scenario.title}`);
    for (const t of six) {
      line(`    ${t.human}: ${t.steps[0] || "(no step)"}`);
    }
  }

  if (allStudioHumanTests().length !== HUMAN_TEST_SCENARIOS.length * 6) {
    failed += 1;
    line("  FAIL total perspective count");
  }

  line("");
  if (failed) {
    line(`=== FAILED (${failed}) ===`);
    process.exit(1);
  }
  line("=== ok · studio human tests + builds ready ===");
}

main();
