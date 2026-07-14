/** Bump when ORWDSetup auth / explore-enable behavior changes. */
export const ORWD_SETUP_VERSION = "1.0.2";

export const ORWD_SETUP_INSTALL_METHOD = "orwd-optional-echo" as const;

/** e.g. ORWDSetup-v1.0.0-rh8.cmd */
export function orwdSetupFilename(rhinoVersion: "7" | "8"): string {
  return `ORWDSetup-v${ORWD_SETUP_VERSION}-rh${rhinoVersion}.cmd`;
}

export function orwdSetupVersionPayload() {
  return {
    version: ORWD_SETUP_VERSION,
    install_method: ORWD_SETUP_INSTALL_METHOD,
    requires_echo: false,
    recommends: "EchoSetup",
    filenames: {
      rhino8: orwdSetupFilename("8"),
      rhino7: orwdSetupFilename("7"),
    },
    download_urls: {
      rhino8: `/api/rhino/orwd/setup?download=auto&version=8`,
      rhino7: `/api/rhino/orwd/setup?download=auto&version=7`,
    },
  };
}

/** @deprecated Prefer ORWD_SETUP_VERSION */
export const FORWARD_SETUP_VERSION = ORWD_SETUP_VERSION;

/** @deprecated Prefer ORWD_SETUP_INSTALL_METHOD */
export const FORWARD_SETUP_INSTALL_METHOD = ORWD_SETUP_INSTALL_METHOD;

/** @deprecated Prefer orwdSetupFilename */
export function forwardSetupFilename(rhinoVersion: "7" | "8"): string {
  return orwdSetupFilename(rhinoVersion);
}

/** @deprecated Prefer orwdSetupVersionPayload */
export function forwardSetupVersionPayload() {
  return orwdSetupVersionPayload();
}
