/**
 * Neural speech for Doud replies.
 * Display text stays spelled Doud. Only the audio payload says dude.
 * OpenAI gpt-4o-mini-tts (voice coral) when a key is present.
 * ElevenLabs when ESI_HEY_DOOD_TTS=elevenlabs.
 */

export type HeyDoodTtsConfig = {
  provider: "openai" | "elevenlabs";
  apiKey: string;
  voice: string;
  model: string;
  base: string;
};

const OPENAI_VOICE = "coral";
const OPENAI_MODEL = "gpt-4o-mini-tts";
const ELEVEN_VOICE = "21m00Tcm4TlvDq8ikWAM";
const ELEVEN_MODEL = "eleven_turbo_v2_5";

export function pronounceDoudForSpeech(displayText: string): string {
  return String(displayText || "").replace(/\b[Dd]oud\b/g, "dude");
}

export function resolveHeyDoodTts(input: {
  tts?: string;
  ttsKey?: string;
  visionKey?: string;
  voice?: string;
  model?: string;
  base?: string;
}): HeyDoodTtsConfig | null {
  const mode = String(input.tts || "").trim().toLowerCase();
  if (mode === "off" || mode === "0" || mode === "sapi" || mode === "none") return null;
  const ttsKey = String(input.ttsKey || "").trim();
  const visionKey = String(input.visionKey || "").trim();
  if (mode === "elevenlabs" || mode === "eleven") {
    if (!ttsKey) return null;
    return {
      provider: "elevenlabs",
      apiKey: ttsKey,
      voice: String(input.voice || "").trim() || ELEVEN_VOICE,
      model: String(input.model || "").trim() || ELEVEN_MODEL,
      base: (String(input.base || "").trim() || "https://api.elevenlabs.io").replace(/\/+$/, ""),
    };
  }
  const key = ttsKey || visionKey;
  if (!key) return null;
  if (mode && mode !== "openai") return null;
  return {
    provider: "openai",
    apiKey: key,
    voice: String(input.voice || "").trim() || OPENAI_VOICE,
    model: String(input.model || "").trim() || OPENAI_MODEL,
    base: (String(input.base || "").trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
  };
}

export function pcm16ToWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function synthesizeHeyDoodSpeech(
  config: HeyDoodTtsConfig,
  displayText: string,
): Promise<Buffer> {
  const spoken = pronounceDoudForSpeech(displayText).trim().slice(0, 600);
  if (!spoken) throw new Error("empty");
  if (config.provider === "elevenlabs") return synthesizeEleven(config, spoken);
  return synthesizeOpenAi(config, spoken);
}

async function synthesizeOpenAi(config: HeyDoodTtsConfig, spoken: string): Promise<Buffer> {
  const upstream = await fetch(`${config.base}/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      voice: config.voice,
      input: spoken,
      instructions:
        "Speak in a warm, clear, natural conversational voice, like a person sitting beside the user at their computer. American English. Moderate pace. Not a public-address system.",
      response_format: "wav",
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!upstream.ok) throw new Error("tts_failed");
  const bytes = Buffer.from(await upstream.arrayBuffer());
  if (bytes.length < 48 || bytes[0] !== 0x52 || bytes[1] !== 0x49) throw new Error("tts_unreadable");
  return bytes;
}

async function synthesizeEleven(config: HeyDoodTtsConfig, spoken: string): Promise<Buffer> {
  const url =
    `${config.base}/v1/text-to-speech/${encodeURIComponent(config.voice)}` +
    "?output_format=pcm_16000";
  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/octet-stream",
    },
    body: JSON.stringify({
      text: spoken,
      model_id: config.model,
      voice_settings: { stability: 0.45, similarity_boost: 0.75 },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!upstream.ok) throw new Error("tts_failed");
  const pcm = Buffer.from(await upstream.arrayBuffer());
  if (pcm.length < 2) throw new Error("tts_unreadable");
  return pcm16ToWav(pcm, 16000);
}
