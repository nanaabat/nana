/** Bump when EchoSetup auth / Rhino-boot behavior changes - check /api/rhino/setup/version after deploy. */
/** 1.6.1: stop Move freeze (no Idle Core Prefetch / no per-edit viewport / deferred History refresh) */
export const ECHO_SETUP_VERSION = "1.6.1";

export const ECHO_SETUP_INSTALL_METHOD = "registry-first" as const;

/** e.g. EchoSetup-v1.4.0-rh8.cmd */
export function echoSetupFilename(rhinoVersion: "7" | "8"): string {
  return `EchoSetup-v${ECHO_SETUP_VERSION}-rh${rhinoVersion}.cmd`;
}

export function echoSetupVersionPayload() {
  return {
    version: ECHO_SETUP_VERSION,
    install_method: ECHO_SETUP_INSTALL_METHOD,
    filenames: {
      rhino8: echoSetupFilename("8"),
      rhino7: echoSetupFilename("7"),
    },
    download_urls: {
      rhino8: `/api/rhino/setup?download=auto&version=8`,
      rhino7: `/api/rhino/setup?download=auto&version=7`,
    },
  };
}
