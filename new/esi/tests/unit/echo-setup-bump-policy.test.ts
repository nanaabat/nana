import { describe, expect, it } from "vitest";
import {
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER,
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  ECHO_SETUP_V2_VERSION,
  ILLUSTRATOR_ECHO_SETUP_VERSION,
} from "@/lib/echo/echo-setup-bump-policy";
import { illustratorEchoSetupVersionPayload } from "@/lib/illustrator/echo-setup-version";
import { echoSetupV2VersionPayload } from "@/lib/echo/echo-setup-v2-version";

describe("Echo setup bump policy", () => {
  it("keeps Illustrator and unified v2 versions in one coupled ledger", () => {
    expect(ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER.illustrator).toBe(
      ILLUSTRATOR_ECHO_SETUP_VERSION,
    );
    expect(ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER.unified_v2).toBe(ECHO_SETUP_V2_VERSION);
    expect(ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER.seq).toBe(ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ);
  });

  it("surfaces coupled bump seq on both setup version payloads", () => {
    const il = illustratorEchoSetupVersionPayload();
    const v2 = echoSetupV2VersionPayload(["rhino", "revit", "illustrator"]);
    expect(il.coupled_unified_bump_seq).toBe(ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ);
    expect(v2.coupled_illustrator_bump_seq).toBe(ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ);
  });
});
