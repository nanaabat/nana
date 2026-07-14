/** Bump when MistSetup auth / canvas-enable behavior changes. */
export const MIST_SETUP_VERSION = "1.0.0";

export const MIST_SETUP_INSTALL_METHOD = "mist-requires-echo-plugin" as const;

export function mistSetupFilename(rhinoVersion: "7" | "8"): string {
  return `MistSetup-v${MIST_SETUP_VERSION}-rh${rhinoVersion}.cmd`;
}

export function mistSetupVersionPayload() {
  return {
    version: MIST_SETUP_VERSION,
    install_method: MIST_SETUP_INSTALL_METHOD,
    requires_echo: true,
    recommends: "EchoSetup",
    filenames: {
      rhino8: mistSetupFilename("8"),
      rhino7: mistSetupFilename("7"),
    },
    download_urls: {
      rhino8: `/api/rhino/mist/setup?download=auto&version=8`,
      rhino7: `/api/rhino/mist/setup?download=auto&version=7`,
    },
  };
}
