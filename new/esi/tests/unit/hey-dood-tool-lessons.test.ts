import { describe, expect, it } from "vitest";
import {
  corpusLessonCount,
  goldenUtteranceCases,
  matchToolLesson,
  topicFromUtterance,
} from "@/lib/ooo/hey-dood-tool-lessons";

describe("hey dood tool lessons", () => {
  it("ships a sketch and tool corpus", () => {
    expect(corpusLessonCount()).toBeGreaterThanOrEqual(18);
  });

  it("scores longest keyword per host", () => {
    expect(matchToolLesson("rhino", topicFromUtterance("hey dude how do I sketch a line"))?.id).toBe(
      "rhino-line",
    );
    expect(matchToolLesson("illustrator", topicFromUtterance("dood show me the pen tool"))?.id).toBe(
      "ill-pen",
    );
    expect(matchToolLesson("rhino", topicFromUtterance("hey dood extrude"))?.id).toBe(
      "rhino-extrude-crv",
    );
  });

  it("golden utterances route to expected lesson ids or stuck", () => {
    for (const row of goldenUtteranceCases()) {
      const topic = topicFromUtterance(row.utterance);
      const hit = matchToolLesson(row.host, topic);
      if (row.lesson_id === "stuck") {
        expect(hit).toBeNull();
      } else {
        expect(hit?.id).toBe(row.lesson_id);
      }
    }
  });
});
