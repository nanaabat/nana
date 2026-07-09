/** Bump when Revit EchoSetup auth / install behavior changes. */
export const REVIT_ECHO_SETUP_VERSION = "1.0.0";

export function revitEchoSetupFilename(revitYear: "2024" | "2025"): string {
  return `EchoSetup-Revit-v${REVIT_ECHO_SETUP_VERSION}-rv${revitYear}.cmd`;
}

export function revitEchoSetupVersionPayload() {
  return {
    version: REVIT_ECHO_SETUP_VERSION,
    host: "revit",
    engine_profile_id: "OOO-ECHO-r1",
    filenames: {
      revit2025: revitEchoSetupFilename("2025"),
      revit2024: revitEchoSetupFilename("2024"),
    },
    download_urls: {
      revit2025: `/api/revit/setup?download=auto&version=2025`,
      revit2024: `/api/revit/setup?download=auto&version=2024`,
    },
  };
}
