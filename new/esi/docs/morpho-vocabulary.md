# Apraba vocabulary

**Apraba** is the public app: person + process — for everyone who makes anything (a day, a style, a dress, a product).  
Canonical definitions: [`lib/copy/morpho.ts`](../lib/copy/morpho.ts).

**Esi** remains the time machine (desk, vault, Chronicle). Apraba is how the world meets the person behind the becoming.

---

## Brand

| | |
|--|--|
| App | **Apraba** |
| Tagline | Person. Process. Becoming. |
| Lede | See the person, and travel the line of how it became — day, style, dress, or anything you make. |

Everyday: *“Open their Apraba.”* / *“I’m on Apraba.”*

Activity words inside Apraba: Morphline, Morphreel, Morphron, Timorph, etc.

---

## Activities (not alternate product names)

These terms describe **what you do** inside Morpho.

| Term | Role | What you do | Everyday speech |
|------|------|-------------|-----------------|
| **Morphron** | Person + process as one scrubbable becoming-line | Open someone’s Morphron; scrub through who they were while they made it | “Scrub their Morphron.” / “Morphron that day.” |
| **Morphosis** | The becoming itself — start → now (good, bad, obvious) | Watch how something turned into what it is | “Watch the morphosis.” |
| **Morphback** | Jump to an earlier moment in the process | Travel back to a week, a save, a mood | “Morph back to week 2.” |
| **Morphreel** | A short process story — you + the work, in order | Capture and drop a reel of the journey | “Drop a Morphreel.” |
| **Morphline** | Linked timeline of events under the same process | Walk the line; each moment connects to the next | “Walk their Morphline.” |
| **Morphe** | The form at a point in time — as it was then | Land on a specific shape or version | “That’s the morphe from Paris.” |
| **Timorph** | The capture act — stamp you + this moment into Morpho | Phone action: take the pic or video as you go | “Timorph it.” |

---

## Nesting

```
Morpho (activities inside Apraba)
 └── Morphron (person + process as one thing you can scrub)
      ├── Morphline (linked timeline — events under the same process)
      │    ├── Morphosis (watching the becoming)
      │    ├── Morphe (a single form / checkpoint)
      │    └── Morphback (jump to an earlier point)
      └── Morphreel (a short story cut from the line)
 Timorph = how new moments enter (phone capture)
```

**How you see it in the public feed**

The public Apraba page and Explore are a **normal social feed** — vertical posts you scroll (avatar, media, caption, time), like Instagram / TikTok.

- Same process posts can sit next to each other with a soft lightning link (almost invisible).
- Tap **View process** (or the process name) → sheet opens with the horizontal linked strip + **Process | Behind**.
- That strip/graph is the model underneath — not what you stare at while scrolling the feed.

Explore = discovery feed across people. Profile Morphline = that person’s feed.

---

## Product grammar

| Term | Job |
|------|-----|
| **Timorph** | capture |
| **Morphreel** | share a slice |
| **Morphline** | follow a linked process timeline |
| **Morphron** | follow a person through their work |
| **Morphback** | time travel |
| **Morphe** | land on a form |
| **Morphosis** | feel the becoming |

---

## Locked distinctions

Do not blur these in UI or marketing:

| Pair | Rule |
|------|------|
| **Morphron** vs **Morphline** | Morphron = the *person* through time; Morphline = the *process* as a linked timeline. |
| **Morphreel** vs **Morphosis** | Morphreel = a *posted story*; Morphosis = the *experience* of watching change. |
| **Timorph** vs **Morphback** | Timorph *adds* a moment; Morphback *returns* to one. |
| **Morphe** vs **Morphosis** | Morphe = the thing at a *point*; Morphosis = the whole *becoming*. |

---

## Apraba ↔ Esi

| Layer | Name | Role |
|-------|------|------|
| Studio memory | **Esi** (+ OOO / Chronicle) | Desk, vault, saves, time machine for the work |
| Public world | **Apraba** | Person + linked process; phone capture; for everyone |

Bridge: vault memory and Chronicle power the process; Apraba is how the world meets the person behind it.

Related: [`docs/ooo-vocabulary.md`](ooo-vocabulary.md).

---

## Phone app (Timorph)

Expo app lives at [`apps/morpho-mobile`](../../apps/morpho-mobile). Same Apraba vocabulary:

- Sign in with the Esi account (Supabase Bearer)
- **Timorph** posts to `POST /api/moments`
- Public moments appear on `/u/[handle]` Morphreel + Morphline

Default API target while publishing: staging `https://m7k9n2.tryesi.com`.
