/**
 * EchoSetup v2 — unified multi-host installer.
 * Bump when ANY included host install logic in v2 changes.
 * Per-host versions (Rhino 1.5.x, Revit 1.0.x, …) stay independent.
 */
export const ECHO_SETUP_V2_VERSION = "2.0.0";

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
  };
}
