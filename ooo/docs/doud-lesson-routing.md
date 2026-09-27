# Doud lesson routing (voice teacher)

Status: Sep 2026. Product context: `ooo/docs/doud-voice-beats-heyclicky-plan.md`.

## Pipeline

1. **Utterance** from Whisper, browser STT, or typed line in the Doud panel.
2. **Normalize** (lowercase, strip punctuation, collapse spaces). Wake words (`hey doud`, `dude`, …) stripped to a **topic** string in `HeyDoodCoach` / `hey-dood-coach.js`.
3. **Intro gate** (call name) runs before routing when `~/.esi/hey-dood.json` has no `call_name` yet.
4. **Named actions** (Connect, Seal, Land, my turn, status, …) short-circuit with `reason: action`. Seal never Lands.
5. **Host filter** (`rhino` vs `illustrator`).
6. **Tool lesson corpus** (`ooo/connectors/shared/hey-dood-tool-lessons.json`): keyword score, **longest match wins**. Hit sets `reason: corpus` and a stable `lesson_id` (for example `rhino-interp-crv`, `ill-pen`).
7. **Regex fallback** in `HeyDoodCoach` when no corpus hit (legacy `sketch-line`, `stuck`, …).
8. **Vision HTTP** (`/api/dood/hey`) only when the local lesson id is **`stuck`** (low confidence). Local corpus and regex matches do not call vision.

## Good vs bad

| Good | Bad |
|------|-----|
| Golden utterances in `hey-dood-golden-utterances.json` map to one `lesson_id` | Same phrase maps to two ids depending on host |
| Longest keyword wins (`pen tool` over `pen`) | Substring false positives without padded word boundaries |
| `executes_geometry` stays false for all teacher paths | Model or host runs geometry from voice |
| Vision only on `stuck` | Vision on every utterance (latency, cost, drift) |

Run golden checks:

- Vitest: `new/esi/tests/unit/hey-dood-tool-lessons.test.ts`
- Dotnet: `HeyDoodCoachTests` corpus cases
- Node: `hey-dood-coach.js` `selfTest()` (shared + Illustrator CEP copy)

## Future: embedding RAG tier (Egyir)

Do **not** build yet. When added, insert **after** corpus keyword score and **before** vision:

- Embed utterance + lesson keywords offline.
- Require a confidence floor; otherwise fall through to regex then vision.
- Keep `lesson_id` on telemetry (`doud.lesson`) for parity with corpus ids.

Canonical corpus file: `ooo/connectors/shared/hey-dood-tool-lessons.json`. Web parity module: `new/esi/lib/ooo/hey-dood-tool-lessons.ts`.
