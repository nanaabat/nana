/** Bump when Illustrator EchoSetup auth / install behavior changes. */
export const ILLUSTRATOR_ECHO_SETUP_VERSION = "1.0.0";

export function illustratorEchoSetupFilename(): string {
  return `EchoSetup-Illustrator-v${ILLUSTRATOR_ECHO_SETUP_VERSION}.cmd`;
}

export function illustratorEchoSetupVersionPayload() {
  return {
    version: ILLUSTRATOR_ECHO_SETUP_VERSION,
    host: "illustrator",
    engine_profile_id: "OOO-ECHO-r1",
    filename: illustratorEchoSetupFilename(),
    download_url: "/api/illustrator/setup?download=auto",
    install_method: "uxp-sideload",
  };
}
