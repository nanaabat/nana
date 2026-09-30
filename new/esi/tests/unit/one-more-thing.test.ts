import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  OMT_LINES,
  OMT_TOOLS,
  chainPath,
  lerpPath,
  omtCuesFired,
  omtFrame,
  omtLineAt,
  omtSpoken,
  omtToolWeight,
  omtEnqueue,
  omtLineById,
  omtLinesCrossed,
  omtQueueShouldClear,
  OMT_QUEUE_MAX,
  OMT_PACE_VH_PER_SEC,
  ONE_MORE_THING_TRACK_VH,
  omtBeatTime,
  omtProgressAt,
  omtProsodyFlags,
  OMT_HEARD_NONE,
  omtCaption,
  omtHeard,
  omtVoiceSrc,
  type OmtBeat,
} from "@/lib/landing/one-more-thing";

const root = process.cwd();

/** Choreography values below are on the drawing's clock; this finds the scroll progress. */
const at = omtProgressAt;

const SCRIPT: readonly [id: string, speaker: "you" | "doud"][] = [
  ["one-more", "doud"],
  ["hey", "you"],
  ["help", "doud"],
  ["stuck", "you"],
  ["lift", "doud"],
  ["dip", "you"],
  ["yours", "doud"],
  ["drape", "you"],
  ["ahead", "doud"],
  ["scared", "you"],
  ["check", "doud"],
  ["failed", "you"],
  ["changed", "doud"],
  ["back", "you"],
  ["found", "doud"],
  ["relief", "you"],
  ["cables", "doud"],
  ["try", "you"],
  ["eco", "you"],
  ["carbon", "doud"],
  ["timber", "you"],
  ["holds", "doud"],
  ["client", "you"],
  ["where", "doud"],
  ["render", "you"],
  ["coming", "doud"],
  ["cut", "you"],
  ["ready", "doud"],
  ["tomorrow", "you"],
  ["bye", "doud"],
];

describe("one more thing conversation", () => {
  it("keeps the script in order with a speaker on every line", () => {
    expect(OMT_LINES.map((l) => [l.id, l.speaker])).toEqual(SCRIPT);
    const ats = OMT_LINES.map((l) => l.at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
  });

  it("opens with the exchange, not a monologue", () => {
    expect(OMT_LINES.slice(0, 3).map((l) => l.text)).toEqual([
      "Oh, one more thing…",
      "Hey Doud!",
      "Hey! What can I help you with today?",
    ]);
    expect(OMT_LINES.some((l) => /talk to me|where we.ve been|so we can keep going/i.test(l.text))).toBe(false);
  });

  it("opens on a quiet pause, then one big line at a time", () => {
    expect(omtFrame(at(0.02)).oneMore).toBe(0);
    expect(omtFrame(at(0.02)).lineIndex).toBe(-1);
    expect(omtFrame(at(0.05)).oneMore).toBe(1);
    expect(omtFrame(at(0.085)).hey).toBe(1);
    expect(omtFrame(at(0.085)).oneMore).toBe(0);
    expect(omtFrame(at(0.118)).help).toBe(1);
    expect(omtFrame(at(0.125)).wake).toBe(1);
  });

  it("lands each beat after its line", () => {
    const beats: [number, OmtBeat][] = [
      [0.166, "stuckMarks"],
      [0.19, "doudSlope"],
      [0.21, "scratch"],
      [0.221, "youDip"],
      [0.246, "agreeDip"],
      [0.301, "agreeDrape"],
      [0.353, "simRun"],
      [0.363, "fail"],
      [0.4, "whatChanged"],
      [0.451, "rewind"],
      [0.527, "branch"],
      [0.579, "carbon"],
      [0.637, "timber"],
      [0.696, "here"],
      [0.796, "fab"],
      [0.866, "assemble"],
    ];
    for (const [p, key] of beats) expect(omtFrame(at(p))[key], key).toBe(1);
  });

  it("changes the precise drawing only after you agree", () => {
    const talking = omtFrame(at(0.221));
    expect(talking.doudSlope).toBe(1);
    expect(talking.scratch).toBe(1);
    expect(talking.level).toBe(0);
    expect(omtFrame(at(0.246)).level).toBe(1);
    expect(omtFrame(at(0.274)).level).toBe(1);
    expect(omtFrame(at(0.301)).level).toBe(2);
    expect(omtFrame(at(0.451)).level).toBe(1);
    expect(omtFrame(at(0.496)).level).toBe(1);
    expect(omtFrame(at(0.527)).level).toBe(2);
    expect(omtFrame(at(0.605)).timber).toBe(0);
  });

  it("moves through the tools as the conversation needs them", () => {
    expect(omtFrame(at(0.2)).toolStep).toBe(0);
    expect(omtFrame(at(0.34)).toolStep).toBe(1);
    expect(omtFrame(at(0.6)).toolStep).toBe(1);
    expect(omtFrame(at(0.67)).toolStep).toBe(2);
    expect(omtFrame(at(0.74)).toolStep).toBe(3);
    expect(omtFrame(at(0.8)).toolStep).toBe(OMT_TOOLS.length - 1);
    expect(omtToolWeight(0.5, 0) + omtToolWeight(0.5, 1)).toBeCloseTo(1);
  });

  it("hands the pill off at the end", () => {
    expect(omtFrame(at(0.5)).pill).toBe(1);
    expect(omtFrame(at(0.97)).pill).toBe(0);
  });
});

describe("one more thing voice", () => {
  const ids = (lines: readonly { id: string }[]) => lines.map((item) => item.id);

  it("queues each line once when scroll reaches it, never when scrolling back", () => {
    expect(ids(omtLinesCrossed(at(0.02), at(0.031)))).toEqual(["one-more"]);
    expect(omtLinesCrossed(at(0.031), at(0.04))).toEqual([]);
    expect(omtLinesCrossed(at(0.04), at(0.02))).toEqual([]);
    expect(ids(omtLinesCrossed(at(0.13), at(0.2)))).toEqual(["stuck", "lift", "dip"]);
  });

  it("plays the whole conversation in order at a reading pace", () => {
    let queue: string[] = [];
    const heard: string[] = [];
    let prev = 0;
    for (const item of OMT_LINES) {
      const next = item.at + 0.001;
      queue = omtEnqueue(queue, omtLinesCrossed(prev, next));
      prev = next;
      heard.push(...queue.splice(0));
    }
    expect(heard).toEqual(OMT_LINES.map((item) => item.id));
  });

  it("times each line after the clip before it, so a steady reading scroll hears every word", () => {
    for (let i = 1; i < OMT_LINES.length; i++) {
      expect(OMT_LINES[i].at, OMT_LINES[i].id).toBeGreaterThan(OMT_LINES[i - 1].at);
    }
    const scrollVh = ONE_MORE_THING_TRACK_VH - 100;
    const listen = (vhPerSec: number) => {
      const dt = 0.05;
      const dp = (vhPerSec * dt) / scrollVh;
      let p = 0;
      let t = 0;
      let busyUntil = 0;
      let queue: string[] = [];
      const heard: string[] = [];
      while (p < 1) {
        const next = Math.min(1, p + dp);
        queue = omtEnqueue(queue, omtLinesCrossed(p, next));
        p = next;
        t += dt;
        if (t >= busyUntil && queue.length) {
          const id = queue.shift()!;
          heard.push(id);
          busyUntil = t + omtLineById(id)!.sec;
        }
      }
      return heard;
    };
    expect(listen(OMT_PACE_VH_PER_SEC)).toEqual(OMT_LINES.map((item) => item.id));
    expect(listen(OMT_PACE_VH_PER_SEC * 3).length).toBeLessThan(OMT_LINES.length);
  });

  it("keeps each clip length in the timeline true to the file", () => {
    // edge-tts writes 24 kHz 48 kbps mono mp3: 6000 bytes per second.
    for (const item of OMT_LINES) {
      const seconds = statSync(join(root, "public", omtVoiceSrc(item))).size / 6000;
      expect(Math.abs(seconds - item.sec), item.id).toBeLessThanOrEqual(0.25);
    }
  });

  it("lands every line on its beat in the drawing", () => {
    for (const item of OMT_LINES) {
      expect(omtBeatTime(item.at), item.id).toBeCloseTo(item.beat, 6);
      expect(omtProgressAt(item.beat), item.id).toBeCloseTo(item.at, 6);
    }
    expect(omtBeatTime(0)).toBe(0);
    expect(omtBeatTime(1)).toBe(1);
  });

  it("captions exactly the clip being heard when sound is on", () => {
    const lift = omtLineById("lift")!;
    const dip = omtLineById("dip")!;
    const far = omtLineById("carbon")!;
    let heard = OMT_HEARD_NONE;
    expect(omtCaption(true, heard, far)).toBeNull();
    heard = omtHeard(heard, { type: "playing", line: lift });
    expect(omtCaption(true, heard, far)).toBe(lift);
    expect(heard.speaking).toBe(true);
    heard = omtHeard(heard, { type: "ended" });
    expect(omtCaption(true, heard, far), "holds between clips").toBe(lift);
    expect(heard.speaking).toBe(false);
    heard = omtHeard(heard, { type: "playing", line: dip });
    expect(omtCaption(true, heard, far)).toBe(dip);
    heard = omtHeard(heard, { type: "clear" });
    expect(omtCaption(true, heard, far)).toBeNull();
  });

  it("captions the scroll position when sound is off", () => {
    const lift = omtLineById("lift")!;
    const far = omtLineById("carbon")!;
    const heard = omtHeard(OMT_HEARD_NONE, { type: "playing", line: lift });
    expect(omtCaption(false, heard, far)).toBe(far);
    expect(omtCaption(false, OMT_HEARD_NONE, null)).toBeNull();
  });

  it("waits for the playing clip, then plays the next in order", () => {
    let queue = omtEnqueue([], omtLinesCrossed(at(0.13), at(0.15)));
    expect(queue).toEqual(["stuck"]);
    queue = omtEnqueue(queue, omtLinesCrossed(at(0.15), at(0.17)));
    expect(queue).toEqual(["stuck", "lift"]);
  });

  it("drops the oldest waiting lines after a fast scroll so the voice stays close", () => {
    expect(OMT_QUEUE_MAX).toBe(2);
    expect(omtEnqueue(["stuck"], omtLinesCrossed(at(0.15), at(0.23)))).toEqual(["dip", "yours"]);
    expect(omtEnqueue([], omtLinesCrossed(at(0), at(0.9)))).toEqual(["tomorrow", "bye"]);
  });

  it("clears on scrolling back or leaving the section, not on tiny bounces", () => {
    expect(omtQueueShouldClear(0.3, 0.25)).toBe(true);
    expect(omtQueueShouldClear(0.3, 0.298)).toBe(false);
    expect(omtQueueShouldClear(0.3, 0.31)).toBe(false);
    expect(omtQueueShouldClear(0.05, 0)).toBe(true);
    expect(omtQueueShouldClear(0.95, 1)).toBe(true);
  });

  it("finds lines by id and by scroll", () => {
    expect(omtLineById("bye")?.speaker).toBe("doud");
    expect(omtLineById("nope")).toBeNull();
    expect(omtLineAt(at(0.24))?.id).toBe("yours");
  });

  it("speaks Doud as dude, keeps Doud on screen", () => {
    const hey = OMT_LINES.find((l) => l.id === "hey");
    expect(hey?.text).toBe("Hey Doud!");
    expect(hey?.spoken).toBe("Hey Dude!");
    expect(OMT_LINES.find((l) => l.id === "tomorrow")?.spoken).toBe("Thanks, Dude. Really. Same time tomorrow?");
    expect(omtSpoken("Doud keeps it.")).toBe("Dude keeps it.");
    for (const item of OMT_LINES) expect(item.spoken).not.toMatch(/Doud/);
  });

  it("says exactly the words on screen, only punctuated for delivery", () => {
    const words = (s: string) =>
      s
        .toLowerCase()
        .replace(/[‘’]/g, "'")
        .replace(/\bdude\b/g, "doud")
        .match(/[a-z0-9']+/g);
    for (const item of OMT_LINES) expect(words(item.spoken), item.id).toEqual(words(item.text));
  });

  it("carries feeling in the words, with near neutral delivery", () => {
    for (const item of OMT_LINES) {
      expect(Math.abs(item.prosody.rate), item.id).toBeLessThanOrEqual(5);
      expect(Math.abs(item.prosody.pitch), item.id).toBeLessThanOrEqual(3);
      expect(item.prosody.volume, item.id).toBe(0);
      expect(item.text.length, item.id).toBeLessThanOrEqual(90);
      expect(item.text, item.id).not.toMatch(/\b(ugh|hm|ooh|ha|phew)\b/i);
      expect(item.spoken, item.id).not.toMatch(/\bno\b/i);
      expect(item.spoken, item.id).not.toMatch(/!!|\?\?|\.\.\..*\.\.\./);
    }
    expect(omtProsodyFlags({ rate: 0, pitch: 0, volume: 0 })).toEqual({ rate: "+0%", pitch: "+0Hz", volume: "+0%" });
  });

  it("lands the failure sound with the shock line", () => {
    const failed = omtLineById("failed")!;
    expect(omtCuesFired(omtFrame(at(failed.beat - 0.001)), omtFrame(at(failed.beat + 0.001)))).toEqual(["fail"]);
  });

  it("ships exactly one clip per line, generated from the same spoken text and delivery", () => {
    const script = readFileSync(join(root, "scripts/generate-doud-voice-placeholders.ps1"), "utf8");
    for (const item of OMT_LINES) {
      const f = omtProsodyFlags(item.prosody);
      expect(script, item.id).toContain(
        `id = "${item.id}"; speaker = "${item.speaker}"; rate = "${f.rate}"; pitch = "${f.pitch}"; volume = "${f.volume}"; spoken = "${item.spoken}"`,
      );
      expect(existsSync(join(root, "public", omtVoiceSrc(item))), item.id).toBe(true);
    }
    const clips = readdirSync(join(root, "public/landing/doud-voice")).filter((f) => f.endsWith(".mp3"));
    expect(clips.sort()).toEqual(OMT_LINES.map((l) => `${l.id}.mp3`).sort());
  });

  it("fires effects forward only", () => {
    expect(omtCuesFired(omtFrame(at(0.22)), omtFrame(at(0.23)))).toEqual(["agree"]);
    expect(omtCuesFired(omtFrame(at(0.23)), omtFrame(at(0.22)))).toEqual([]);
    expect(omtCuesFired(omtFrame(at(0.32)), omtFrame(at(0.34)))).toEqual(["tool"]);
    expect(omtCuesFired(omtFrame(at(0.34)), omtFrame(at(0.37)))).toEqual(["fail"]);
  });
});

describe("one more thing sketch helpers", () => {
  it("blends paths that share commands", () => {
    expect(lerpPath("M 0 0 L 10 20", "M 10 10 L 20 40", 0.5)).toBe("M 5 5 L 15 30");
    expect(chainPath(["M 0 0", "M 10 0", "M 10 20"], 1.5)).toBe("M 10 10");
  });

  it("has no em dashes in copy", () => {
    for (const item of OMT_LINES) {
      expect(item.text).not.toContain("\u2014");
      expect(item.spoken).not.toContain("\u2014");
    }
  });
});
