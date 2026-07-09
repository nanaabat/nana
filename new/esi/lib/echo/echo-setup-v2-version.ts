/**
 * EchoSetup v2 (unified) version — sourced from coupled bump policy.
 * @see lib/echo/echo-setup-bump-policy.ts — bump v2 when Illustrator bumps.
 */
import {
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  ECHO_SETUP_V2_VERSION,
} from "@/lib/echo/echo-setup-bump-policy";

export {
  ECHO_SETUP_V2_VERSION,
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER,
} from "@/lib/echo/echo-setup-bump-policy";

export function echoSetupV2Filename(): string {
  return `EchoSetup-v${ECHO_SETUP_V2_VERSION}-all.cmd`;
}

export function echoSetupV2VersionPayload(includedHosts: string[]) {
  return {
    version: ECHO_SETUP_V2_VERSION,
    kind: "unified",
    install_method: "detect-and-install-live-hosts",
    filename: echoSetupV2Filename(),
    included_hosts: includedHosts,
    download_url: "/api/echo/setup?download=auto",
    coupled_illustrator_bump_seq: ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  };
}
