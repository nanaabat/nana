# OOO vocabulary (Time Machine)

## How this maps to Git vs GitHub

- **OOO** is the layer that behaves like **Git**: vaults, commits, branches, merges, Chronicle, Jump — the mechanics of recording and moving through design history.
- **Esi** is the product that behaves like **GitHub**: the apps (web + desktop), accounts, sync, sharing, and the UI where most people work.

OOO is how we *describe* vaults, commits, and Chronicle. **You use Esi in the app**; **install the OOO CLI only if you want terminal or script workflows.** Designers should never need a terminal for the default path.

## Designers vs terminal (both options)

| Path | Who | Friction |
|------|-----|----------|
| **Esi (web or desktop)** | Default for designers | No terminal; buttons, Chronicle, commits in the UI. |
| **`ooo` CLI** | Optional: devs, automation, people who like terminals | Install from `packages/ooo-cli`; writes `.ooo/config.json` like a local anchor. |

Treat the CLI as **fun/power-user**, not a prerequisite — same idea as using GitHub without ever typing `git`.

---

User-facing terms align Git concepts with OOO. **URLs and APIs may still use `project` in paths** until a dedicated migration; the product language is below.

| Git term | OOO (Time Machine) term | Notes |
|----------|-------------------------|--------|
| Repository | **Vault** | One home for 2D/3D assets and timeline. |
| Commit | **Commit** | Unchanged. |
| Branch | **Branch** | Unchanged. |
| Merge | **Merge** | Unchanged. |
| Checkout | **Jump** | Moving through history (“time machine”). |
| History / log | **Chronicle** | Narrative of design evolution. |

## Local tooling (optional)

Install the **`ooo`** CLI from `packages/ooo-cli` (see that folder). It writes `.ooo/config.json` so desktop and future commands share a **vault anchor** on disk, analogous to `.git` for Git. **Not required** to use Esi.

## First slice (designer-first) — what to nail

Use this as a checklist when you only have a day or two: optimize for **least work by the designer** and **no terminal**.

1. **Account** — Sign-in works on web and desktop; session feels trustworthy (errors are plain language).
2. **One happy path** — Create a **vault** → open **Chronicle** → make a **commit** (upload / record state) without leaving the app or reading docs.
3. **Same story everywhere** — Web and desktop use the same API and the same words (Vault, Chronicle, Commit); no “install OOO” gate on that path.
4. **CLI later** — `ooo init` / `.ooo/config` can wait until folder linking or automation matters; don’t block the designer demo on it.
5. **Jump** — If Jump isn’t built yet, don’t expose confusing “checkout” language; Chronicle + current state is enough for v0.

When something breaks, prefer **in-app recovery** (retry, refresh, link to help) over “open Terminal and run…”.

---

See `packages/ooo-cli/README.md` for install and commands.

## Echo engine stack version

The **Echo** bundle is **`OOO-ECHO-r1`** (revision counter; legacy alias **`OOO-ECHO-v1`**) with component pins (FS, COMMIT, MAP, PTR; MERGE optional). Module majors can diverge (e.g. `MAP-v2` + `PTR-v1`); **any** pin change bumps **r** by +1 per deploy. Rules: [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md). Pillars: [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md). API: `GET /api/ooo/engine-manifest` (`named_bundles`, `echo_models`).

**Pulse names** (fun labels when MAP / PTR / … bumps): [`docs/ooo-pulse-codenames.md`](ooo-pulse-codenames.md) — separate from **Chronicle** as timeline language.
