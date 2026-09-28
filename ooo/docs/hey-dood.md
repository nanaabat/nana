# Doud (internal name: hey dood)

Doud is the CAD adapter and the voice buddy, one product. Said like dude. `hey dood` and `hey doud` are the same wake. Learned from [HeyClicky](https://www.heyclicky.com/): invoke, one look at the screen, a spoken answer, an arrow or circle on the control you need. It does not watch all the time.

Doud remembers what you are making through the OOO memory layer (geometry, states, events, thin decisions). It also remembers what to call you, on this machine only, in `~/.esi/hey-dood.json` (`call_name`). That name is not sent to Esi. It stores no screenshots.

Front end says **Doud**. Routes, files, env names, and the `.rhp` may stay `dood` / `hey-dood`.

Product and ML roadmap (teacher, OOO data, Doud mouse): `ooo/docs/hey-doud-product-plan.md`. Data corpora and Egyir/Addo: `ooo/docs/egyir-addo-data-strategy.md`.

## What you say

Wake: `hey doud`, `doud`, `dude`, `hey dude`. `dood` still counts. `duuuude` and `damn dude` are the same wake.

- `hey doud, show me how to extrude`: a lesson, a spoken line, an arrow or circle.
- `doud do this` plus a tool name: the steps. It does not run the tool.
- `hey doud, connect`, `hey dude, seal`, `dude, disconnect`, `dude, open panel`, `dude, version`: the named Dood command, the same way as typing it.
- `dude, land here` / `dude, land`: the only phrase that rewrites Working. Land needs the word land.
- `my turn, dude` / `dude, my turn`: the dude mouse shows, you sketch, Doud points when you call it.
- `your turn` / `dude, your turn` / `your turn, dude`: the dude mouse goes away.
- `dude, where am I` / `what am I making` / `which vault` / `last seal` / `catch me up`: Doud answers from the OOO memory layer. Vault, sheet, last Seal, moments since. No model call, no Core round trip.

- `hey doud, call me Sam`: renames you. The new name is used on later replies.

## First wake

The first time you wake Doud, and `call_name` is empty, Doud says **Hey, what may I call you?**

- Say your name next: `Nana`, or `my name is Nana`. Doud says **Hey, Nana. What do you need?**
- Say the name in the same breath: `hey dood Nana`. Doud keeps it and does not ask again.
- Say a request in that first breath: `hey dood, show me extrude`. Doud asks for your name, then runs the request.
- A command while it is waiting (`connect`, `extrude`, another bare `hey dood`) is not saved as your name. It asks again.
- After that, lessons, status, and vision lines start with your name.

Bare `Dood` typed in Rhino still opens the panel. That command is unchanged.

## What Doud remembers (OOO memory layer)

Doud reads what the host already holds for the open document, plus the name you gave it (`call_name` in `~/.esi/hey-dood.json`):

| Host | Source |
|---|---|
| Rhino | `HeyDoodMemory.For(doc)`: `DocumentSession` (vault title, sheet id), `SealStore` (Seals). |
| Illustrator | `window.DoodPanelContext.work()`: panel state (vault title, sheet name, Seals, moments since the last Seal). |

The same context rides along on every vision call (`context` in `POST /api/dood/hey`) so a lesson can say "in your Lamp vault, on base.ai" instead of guessing. Esi trims it (`parseHeyDoodWorkContext`), never stores it.

## HeyClicky loop, our version

HeyClicky: wake word, one screenshot, a vision model, a spoken sentence, a pointer on the control that clears, and a circle you draw on glass that is not part of the file. We keep that loop and change four things: (1) our route and our key, not their wrapper; (2) named Dood commands run for real through the host command path; (3) the OOO memory layer answers "where am I" without a model; (4) hard locks: Seal never Lands, no auto travel, nothing on the modeling command thread.

Sketch and highlight:

- Highlight: the arrow or circle sits on the Rhino window at the lesson mark, then leaves after 2 seconds. The lesson card can stay so the steps remain readable. In Illustrator the mark is in the panel and hides after 2 seconds.
- Sketch: say `dude, my turn`, then click the dude mouse and drag once. The stroke is chrome. Mouse-up removes the glass. The next lesson sends "circled near x, y" with the screenshot. `your turn` throws the stroke away. Nothing is added to the Rhino document or the Illustrator artboard.

## What it does

1. No welcome when the host opens. Doud speaks only after a wake.
2. Wake phrase, then a lesson for that host (Rhino command line, Illustrator toolbar), spoken when the PC can speak, with a small card and mark.
3. Named commands go through the host's own command path. Rhino: `RhinoApp.RunScript("_DoodSeal")` on the next Idle, never inside a modeling command. Illustrator: the panel's own Connect / Seal / Land buttons.
4. Seal never Lands. `dude, seal` in Rhino is `DoodSeal`. `land` only runs when you said land; in Illustrator only when the Land button is already live.
5. The dude mouse is chrome only (an Eto badge in Rhino, a panel badge in Illustrator). It never adds, moves, or hides Working geometry.

## Two downloads (Doud 1.8.54)

Staff on `/doud` see both buttons. The first is quiet. The second is Doud voice (`buddy=voice`). Everyone else sees only the quiet Download.

| Download | Stamp | Behavior |
|---|---|---|
| `DoodSetup-v1.8.54-rh8.cmd` (default) | `{"buddy":"quiet","unlock":false}` | Normal Doud. Same as 1.8.52 unless you said yes to experience data. |
| `DoodSetup-v1.8.54-rh8-doud.cmd` (`?buddy=voice`) | `{"buddy":"voice","unlock":true}` | Voice on. Listens after load, no welcome, talks after a wake, points, runs named commands. |

**Windows mic (voice download):** For Doud to hear you, open **Settings → Privacy and security → Microphone**. Turn on access and allow **desktop apps** (Rhino or Illustrator). The voice installer prints this; Rhino runs a mic check on first open (`HeyDood MicTest`).

Illustrator: `EchoSetup-Illustrator-v2.0.5.cmd` and `EchoSetup-Illustrator-v2.0.5-doud.cmd`. The panel is 2.0.5.

## Experience data (opt in)

Install asks: collect activity on Doud and Esi so we understand your experience and teach Doud? Default is no. Yes writes `~/.esi/ux-consent.json` and `POST /api/doud/ux-consent`. Then we store `doud.wake` / `doud.action` / `doud.lesson` / `esi.page`. Admin → AI data lists the fields we already have for teaching (vaults, Seals, plan) plus opted-in counts. Never geometry, screenshots, or raw speech.

The quiet setup keeps a hand-written `{"unlock": true}` so a developer machine is not reset by a plain re-install. Run the plain setup on a machine without that override to turn Doud off.

## Protection

- Feature ring `hey_dood` defaults to `staff` (migration `20260923220000_hey_dood_feature_flag.sql`). Session field `hey_dood.teacher_enabled` is true only for accounts inside that ring. Prod migrations are applied by hand.
- `?buddy=voice` downloads return 403 `hey_dood_protected` unless the ring allows the user or the server has `ESI_HEY_DOOD=1`. The Dood + Doud button on `/dood` and the Illustrator page shows only when `teacher_enabled` is true.
- Plugin and panel do nothing unless `~/.esi/hey-dood.json` unlocks them (`unlock: true` or `buddy: "voice"`).
- Rhino: `HeyDood` then `On` (listen), `MicTest` (Siri-style check), `Ask` (type), or `Off`. Off also hides the dude mouse.
- First voice session on a machine runs a mic check once: three seconds of audio, Whisper, then Doud says **I heard: …** and sets `mic_ok` in `~/.esi/hey-dood.json`. Continuous listen stays off until that passes. Illustrator: **Mic test** in the panel, same repeat line.

## Vision (our route)

`POST /api/dood/hey` is Dood's teacher. It is not HeyClicky's worker.

Rhino sends one JPEG of the active view, the phrase, and the memory context. Illustrator sends one PNG of the active artboard (`doodCaptureChroniclePng`), the phrase, and the memory context. Esi calls an OpenAI-compatible vision model and returns words plus a mark. The image is not stored. The reply cannot edit geometry.

The route stays closed until the `hey_dood` ring allows the user or the server has `ESI_HEY_DOOD=1`. The model key is `ESI_HEY_DOOD_API_KEY` on Esi only. Optional: `ESI_HEY_DOOD_API_BASE`, `ESI_HEY_DOOD_MODEL` (default `gpt-4o-mini`).

## Test script (both hosts, both downloads)

Quiet download:
1. Open the host. Nothing speaks, no Doud row, no badge.
2. Rhino `HeyDood` prints "Doud is not in this Dood build".

Doud download:
1. Open the host. Doud runs a mic check once (Rhino auto on voice build, or `HeyDood` → `MicTest`). Say anything for three seconds. Doud speaks **I heard: …** before listen mode starts.
2. Say `hey doud`. The first time, Doud asks what to call you. Say your name. Then say `hey doud, show me extrude`. Doud speaks your name, a card with an arrow appears, the model does not move.
3. Say `dude, my turn`. The dude mouse badge shows. Click it and drag once. The glass stroke leaves on mouse-up. The file does not change.
4. Say `your turn, dude`. The badge goes.
5. Say `hey doud, connect`. Normal Connect runs (same prompts as `dc`).
6. Say `hey dude, seal`. `DoodSeal` runs. The canvas stays put. History shows the new Seal.
7. Say `dude, fix this`. Doud shows a lesson only. Nothing runs.
8. Say `dude, land here` while looking at a past moment. Land runs. Say it at the tip and Land says there is nothing to land.

## Push-to-talk

Default chord is **Ctrl+Shift+Space** in Rhino and Illustrator. Hold starts the mic. Release transcribes once. Power users can set `ptt.chord` in `~/.esi/hey-dood.json`. If that chord does not parse, the loader tries `Ctrl+Alt+Space`, then `Ctrl+Shift+D`.

Win+D is Windows Show Desktop, so the hold never reaches Doud (the window hides and the clip is quiet). On load, a stored `ptt.chord` of `Win+D` or Windows Show Desktop is rewritten to `Ctrl+Shift+Space`.

Rhino uses a low-level keyboard hook while Rhino is the foreground window, including while modeling. Illustrator listens for keydown and keyup while Illustrator or the Doud panel is focused.

Leave for the next pass: Illustrator screen capture, and the live vision key.
