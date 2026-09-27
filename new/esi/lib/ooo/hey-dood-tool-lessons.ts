import corpus from "../../../../ooo/connectors/shared/hey-dood-tool-lessons.json";
import golden from "../../../../ooo/connectors/shared/hey-dood-golden-utterances.json";

export type HeyDoodToolMark = {
  kind: "arrow" | "circle";
  nx: number;
  ny: number;
  label: string;
};

export type HeyDoodToolLessonEntry = {
  id: string;
  host: "rhino" | "illustrator" | "both";
  keywords: string[];
  speak: string;
  steps: string[];
  mark?: HeyDoodToolMark;
  sketch_related?: boolean;
  command_name?: string;
};

export type HeyDoodToolCorpus = {
  version: number;
  lessons: HeyDoodToolLessonEntry[];
};

export function normalizeUtteranceTopic(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pad(text: string): string {
  const n = normalizeUtteranceTopic(text);
  return n ? ` ${n} ` : "";
}

/** Longest keyword match after host filter. Mirrors HeyDoodToolLessons.cs. */
export function matchToolLesson(
  host: string,
  topic: string,
  lessons: HeyDoodToolLessonEntry[] = (corpus as HeyDoodToolCorpus).lessons,
): HeyDoodToolLessonEntry | null {
  const resolved = host === "illustrator" ? "illustrator" : "rhino";
  const text = pad(topic);
  if (!text.trim()) return null;
  let best: HeyDoodToolLessonEntry | null = null;
  let bestScore = 0;
  for (const entry of lessons) {
    if (entry.host !== resolved && entry.host !== "both") continue;
    for (const rawKw of entry.keywords) {
      const kw = pad(rawKw);
      if (!kw.trim()) continue;
      if (text.includes(kw) && kw.trim().length > bestScore) {
        bestScore = kw.trim().length;
        best = entry;
      }
    }
  }
  return best;
}

const WAKE =
  /\b(?:hey\s+)?(?:damn\s+)?(?:dood|doud|du+de)\b/g;

/** Strip wake words the same way hey-dood-coach.js does for golden routing tests. */
export function topicFromUtterance(utterance: string): string {
  const heard = normalizeUtteranceTopic(utterance).replace(/\bdu{2,}de\b/g, "dude");
  if (!/\b(dood|doud|dude)\b/.test(heard)) return "";
  return heard
    .replace(WAKE, " ")
    .replace(/\b(show me how to|show me|how do i|how to|help me|please|do this)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function corpusLessonCount(): number {
  return (corpus as HeyDoodToolCorpus).lessons.length;
}

export function goldenUtteranceCases(): { utterance: string; host: string; lesson_id: string }[] {
  return (golden as { cases: { utterance: string; host: string; lesson_id: string }[] }).cases;
}
