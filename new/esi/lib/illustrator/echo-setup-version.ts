/**
 * Illustrator EchoSetup version — sourced from coupled bump policy.
 * @see lib/echo/echo-setup-bump-policy.ts — bump Illustrator + v2 together.
 */
import {
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  ILLUSTRATOR_ECHO_SETUP_VERSION,
} from "@/lib/echo/echo-setup-bump-policy";

export { ILLUSTRATOR_ECHO_SETUP_VERSION, ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ };

export function illustratorEchoSetupFilename(buddy: "quiet" | "voice" = "quiet"): string {
  const tag = buddy === "voice" ? "-doud" : "";
  return `EchoSetup-Illustrator-v${ILLUSTRATOR_ECHO_SETUP_VERSION}${tag}.cmd`;
}

export function illustratorEchoSetupVersionPayload() {
  return {
    version: ILLUSTRATOR_ECHO_SETUP_VERSION,
    host: "illustrator",
    engine_profile_id: "OOO-ECHO-r1",
    filename: illustratorEchoSetupFilename(),
    download_url: "/api/illustrator/setup?download=auto",
    filename_doud: illustratorEchoSetupFilename("voice"),
    download_url_doud: "/api/illustrator/setup?download=auto&buddy=voice",
    install_method: "cep-window-extensions",
    coupled_unified_bump_seq: ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  };
}
