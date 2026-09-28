import { describe, expect, it } from "vitest";
import {
  pcm16ToWav,
  pronounceDoudForSpeech,
  resolveHeyDoodTts,
} from "@/lib/ooo/hey-dood-tts";

describe("hey dood neural speech", () => {
  it("keeps the written spelling and says dude in the audio payload", () => {
    const written = "Listening for three seconds. Say hey doud, or anything.";
    expect(written).toContain("hey doud");
    expect(written).not.toContain("hey dude");
    expect(pronounceDoudForSpeech(written)).toBe(
      "Listening for three seconds. Say hey dude, or anything.",
    );
    expect(pronounceDoudForSpeech("Open Doud.")).toBe("Open dude.");
    expect(pronounceDoudForSpeech("Open Doud.")).not.toContain("Doud");
  });

  it("uses OpenAI coral when a key exists, and stays off when told", () => {
    expect(resolveHeyDoodTts({})).toBeNull();
    expect(resolveHeyDoodTts({ tts: "off", visionKey: "sk-test" })).toBeNull();
    const openai = resolveHeyDoodTts({ visionKey: "sk-test" });
    expect(openai?.provider).toBe("openai");
    expect(openai?.voice).toBe("coral");
    expect(openai?.model).toBe("gpt-4o-mini-tts");
    const eleven = resolveHeyDoodTts({ tts: "elevenlabs", ttsKey: "el-test", voice: "rachel" });
    expect(eleven?.provider).toBe("elevenlabs");
    expect(eleven?.voice).toBe("rachel");
    expect(resolveHeyDoodTts({ tts: "elevenlabs" })).toBeNull();
  });

  it("wraps pcm as wav and does not keep a file", () => {
    const wav = pcm16ToWav(Buffer.from([0, 0, 1, 0]), 16000);
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.length).toBe(48);
  });
});
