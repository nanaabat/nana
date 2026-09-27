/**
 * Optional cloud STT for Doud (staff ring). Local Whisper stays default on the host.
 */

export function heyDoudCloudSttAllowed(opts: {
  ringAllowed: boolean;
  devSwitch: boolean;
  hasApiKey: boolean;
}): boolean {
  return opts.hasApiKey && (opts.ringAllowed || opts.devSwitch);
}

export type HeyDoudSttSessionInfo = {
  mode: "local_default" | "cloud_unconfigured" | "cloud_not_implemented";
  local_whisper: true;
  cloud_available: boolean;
  message: string;
};

export function buildHeyDoudSttSessionInfo(opts: {
  cloudAllowed: boolean;
  hasApiKey: boolean;
}): HeyDoudSttSessionInfo {
  if (!opts.hasApiKey) {
    return {
      mode: "cloud_unconfigured",
      local_whisper: true,
      cloud_available: false,
      message: "Speech stays on your PC with Whisper. Cloud STT is not configured on this server.",
    };
  }
  if (!opts.cloudAllowed) {
    return {
      mode: "local_default",
      local_whisper: true,
      cloud_available: false,
      message: "Speech stays on your PC with Whisper. Cloud STT is staff-only for now.",
    };
  }
  return {
    mode: "cloud_not_implemented",
    local_whisper: true,
    cloud_available: true,
    message:
      "Cloud STT session proxy is not live yet. Keep using local Whisper push-to-talk on Rhino and Illustrator.",
  };
}

/** Heuristic: short UI questions use the fast model; long or heavy CAD topics use deep. */
export function pickHeyDoudVisionModel(
  utterance: string,
  fastModel: string,
  deepModel: string,
): string {
  const u = utterance.trim().toLowerCase();
  if (u.length > 120) return deepModel;
  if (/\b(boolean|network|parametric|grasshopper|subd|history|seal|land|vault)\b/.test(u)) {
    return deepModel;
  }
  return fastModel;
}
