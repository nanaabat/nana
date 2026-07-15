# Echo: Sheet, Seal, Compare, Knife, Fork, Zip

Product model for Echo (Rhino first; all CAD hosts later).  
**Status:** Planning + language locked (ADR-016). Implementation follows A→C.  
**Trace** (trace-paper host model) is a separate Echo-family product. Do not use “trace” for files. See [trace-model](trace-model.md) · [ADR-017](decisions/017-trace-paper-overlay.md).

Related: [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md) · [echo-host-contract](echo-host-contract.md) · [echo-zip](echo-zip.md) · [design-family-model](design-family-model.md)

---

## One sentence

Echo records moments on a **sheet** inside a **vault**; **Seal** marks tips; **Knife** opens a new window on the same vault; **Compare** shows Looking vs Working; **Fork** copies to a new vault (never hollow, licensed if foreign); **Zip** marries a soft child back.

---

## Hierarchy

```
Vault (project_id)
  └── Sheet (CAD file, e.g. massing.3dm)
        └── timelines / moments
              ├── Seal (named tip)
              ├── Knife → child sheet + new host window (soft link)
              └── Zip ← folds knifed line into parent
```

Foreign / portable copy:

```
Vault A  --ForkPackage-->  Vault B (new id, license + credit)
```

---

## Verbs (Echo UI)

| Verb | Same vault? | New window? | User feeling |
|------|-------------|-------------|--------------|
| Seal | Yes | No | “This tip matters” |
| Compare | Yes | No (Phase A: same viewport) | “Look back without losing Now” |
| Knife | Yes | **Yes** | “New layer, still my project” |
| Fork | No (new vault) | Open Exact in host | “My copy / their licensed copy” |
| Zip | Yes (or propose) | Focus parent | “Bring explore home” |

Phase B Compare can use a second pane when Knife opens another window; that is not a Phase A gap.

---

## Knife (detail)

1. Cut at Now or a Seal on the active sheet.
2. Spawn child timeline under the **same** vault.
3. Open a **new Rhino** (host window) with geometry at the cut.
4. Soft link: knifed-from sheet + record id until Zip.
5. Save writes the child sheet file; Identity stays `project_id`.
6. Zip runs merge-back (Merge ↑); child marked married.

Not Knife: Esi History **Fork** (new vault). That remains **Fork**.

---

## ForkPackage (never hollow)

Canonical contract: [fork-package.md](fork-package.md).

Required for every Fork (CAD, Esi, Desktop):

- `host_tool` (rhino, illustrator, …)
- tip artifact(s) native to that host
- history slice + geometry pool slice for Open Exact
- anchor for auto-bind
- if foreign: `license_snapshot`, parent/child credit, `accepted_at`

Failure to package tip geometry = Fork fails (no hollow vault).

---

## License + credit (foreign Fork)

- Forkable public vaults require a license (presets + custom).
- Accept gate before package create.
- Child project page and posts: **Based on** parent · **Continued by** you · license link.

---

## Build into Echo (A→C)

### Phase A
- Seal tip (+ quiet optional soft-auto later) - **in Rhino History + `OooSeal`**
- Compare: selected moment vs Now (Looking read-only) - **one viewport + Looking/Working labels (`OooCompare`)**. This is the Phase A shape, not a temporary limit. Dual CAD view comes with Knife in Phase B.
- Glossary + panel copy: Sheet, not Trace - **done**
- ForkPackage + foreign license/credit on Esi - **shipped (gate + credit + host package)** ([fork-package.md](fork-package.md), migration `20260715160000_fork_package.sql`)
- Open Exact for Rhino tip - **shipped in Rhino Fork** (`ForkPackageService` clones Core + tip .3dm, then Esi fork)

### Phase B
- Knife: second Rhino + geometry + soft-link chrome + Zip - **Knife started (`OooKnife`, History button, child sheet anchor)**
- Compare parent sheet tip vs knifed tip (dual viewport / second window) - **next with Knife**
- Seal nudges before Knife/Zip (skippable)
- Illustrator (next host) same package shape

### Phase C
- Trace model (overlay) on sheets ([ADR-017](decisions/017-trace-paper-overlay.md), [trace-model](trace-model.md))
- Multi-look Compare (hard max)
- Inum cross-open (explicit, limited)
- Custody highlights on shared nodes

---

## Calm UX rules

1. Beginners see Connect, History, Seal, Compare. Knife/Fork/Zip progressive.
2. Looking vs Working always labeled in Compare.
3. No modal mid-model for soft-auto Seal (status + Undo/Rename only).
4. One Accept for foreign Fork; then same Open Exact flow.
5. Mist Checkpoint stays Mist; Echo Seal stays Echo.
