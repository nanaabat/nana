# OOO modular products — Echo, ORWD, Mist, Inum, Trace alone or combined

**Goal:** OOO infrastructure supports **any product alone** or **any combination** — same engine, different entitlements and setup models.

Related: [`../new/esi/docs/ooo-bundle-matrix.md`](../new/esi/docs/ooo-bundle-matrix.md) · [`ooo-orwd-engine-architecture.md`](ooo-orwd-engine-architecture.md) · [`trace-model.md`](trace-model.md) · [`../new/esi/lib/ooo/entitlements.ts`](../new/esi/lib/ooo/entitlements.ts)

---

## Principle

```
OOO = shared infrastructure (Core + Esi platform + modules)
Products = named bundles (Echo, ORWD, Mist, Inum, Trace) = subsets of modules + product APIs + setup
```

| Sell | Customer gets |
|------|-----------------|
| **Echo alone** | Past → present: capture, chronicle, Land, branches (no ORWD suggest/explore) |
| **ORWD alone** | Present → future: brief, suggest, explore, pattern train (minimal or no Echo SKU) |
| **Echo + ORWD** | Full time machine (today’s beta bundle) |
| **Mist alone** | Collaboration / vault sharing layer (on shared Core + auth) |
| **Inum alone** | Multi-CAD / host-agnostic spine (ToolRef, connectors) |
| **Trace alone** | Trace-paper underlays from pool / tip refs (overlay; best with Echo) |
| **Any combo** | Union of modules + union of capabilities |

**One deploy** (Esi + Core + plugins). **Many SKUs** via entitlements — not separate Render services per product.

---

## Three layers (unchanged hosts)

```
┌─────────────────────────────────────────────────────────────┐
│  Product SKUs (Echo | ORWD | Mist | Inum | Trace | combos)   │
│  entitlements · setup models · product APIs · host flags      │
└───────────────────────────────┬─────────────────────────────┘
                                │
┌───────────────────────────────▼─────────────────────────────┐
│  Esi platform (one codebase — esi-test / tryesi)              │
│  auth · projects · chronicle · ORWD/Mist/Inum routes          │
└───────────────────────────────┬─────────────────────────────┘
                                │
┌───────────────────────────────▼─────────────────────────────┐
│  OOO Core (ooo-esi-test / ooo-esi-main on Render)           │
│  records · geometry pool · pull-configuration                 │
└─────────────────────────────────────────────────────────────┘
```

**Do not** fork Core per product. **Do** gate routes and host features by **capability claims** from entitlements.

---

## Modules vs product bundles

**Modules** = atomic licensable engine primitives (already in `module-ids.ts`):

`OOO-COMMIT-1`, `OOO-MAP-1`, `OOO-FILE-1`, `OOO-PTR-1`, `OOO-MERGE-1`, …

**Product bundles** = marketed presets that pin modules + declare product-specific APIs:

| Bundle id | Product | Module pins (target) | Product APIs (Esi) |
|-----------|---------|----------------------|---------------------|
| `OOO-ECHO-rN` | Echo | COMMIT, MAP, FILE, PTR, EXPORT, … | `/ooo/events`, chronicle, Land sync |
| `OOO-ORWD-rN` | ORWD | PTR + **ORWD-PATTERN-1** (new) + optional COMMIT | `/orwd/suggest`, `/orwd/brief`, explore |
| `OOO-MIST-rN` | Mist | MERGE + vault ACL modules | `/mist/…` (collab, share) |
| `OOO-INUM-rN` | Inum | MAP + multi-host registry | `/inum/…`, connector registry |
| `OOO-TRACE-rN` | Trace | **TRACE-1** + pool/read | `/v1/.../trace-stack`, host overlay |
| `OOO-ECHO-rN + OOO-ORWD-rN` | Combo | union of pins | union of routes |

Add **`OOO-ORWD-PATTERN-1`** (or similar) to the module registry when ORWD GA splits from Echo commercially.

---

## Capability model (what gates runtime)

Each session / org carries **capabilities**, not just bundle names:

```typescript
type OooCapabilities = {
  bundles: string[];           // ["OOO-ECHO-r1", "OOO-ORWD-r0"]
  modules: OOOModuleId[];      // effective intersection with ceiling
  capabilities: {
    echo_capture: boolean;     // chronicle + Land
    echo_chronicle: boolean;   // read/write ooo_events
    orwd_explore: boolean;     // tl_explore_*, New explore
    orwd_suggest: boolean;     // pattern + suggest APIs
    orwd_brief: boolean;
    mist_collab: boolean;
    inum_multihost: boolean;
    trace_overlay: boolean;
  };
};
```

**Rules:**

- `orwd_suggest` does **not** require `echo_capture` for billing — but **quality** improves when chronicle exists (warm vs cold start).
- `echo_capture` without `orwd_*` = Echo-only (hide ORWD panel in Rhino).
- `trace_overlay` does **not** require `echo_capture` for billing, but underlays from Moments/Seals need Echo chronicle.
- Combo = both capability sets true.

Derive capabilities from **module pins**, not hardcoded `requires_echo: true` in setup JSON.

---

## Setup models (one installer per product, composable)

Canonical: [ooo-setup-architecture.md](ooo-setup-architecture.md).

| Setup | Enables | Config / flag |
|-------|---------|---------------|
| **OOOSetup** | All entitled products | `ooo-setup.json` + each product flag |
| **EchoSetup** | Echo only | `config.json` auth + `OOO_MVP1B=1` |
| **ORWDSetup** | Orwrd only | `orwd-setup.json` + `OOO_FORWARD=1` |
| **MistSetup** | Mist only | `mist-setup.json` + `OOO_MIST=1` |
| **InumSetup** | Inum (when ready) | `inum-setup.json` + `OOO_INUM=1` |

`config.json` is **CAD auth** (shared), not Echo-owned. Mist and Orwrd write it if missing; they do **not** require Echo Setup.

**Runtime:** `effective_products = entitled ∩ locally_enabled`. Host model switcher only activates combos in that set.

**CAD UI:** every models tab has Install for all CAD apps + per-CAD (Esi for Rhino / Revit / Illustrator). Never call it a plugin.

---

## ORWD alone — what it means technically

| Layer | ORWD-only org |
|-------|----------------|
| **Core** | Optional minimal: genesis + explore timelines if they capture CAD; OR reference-only (brief + images) without full Echo SKU |
| **Esi** | `/orwd/*` routes; chronicle rows tagged `source_product=orwd` if no Echo |
| **Rhino** | ORWD panel + explore; Echo History optional or reduced |
| **Memory** | Pattern train on whatever chronicle exists (may be thin → structural suggest) |

ORWD alone is **valid** — it is “forward workshop + optional memory,” not a broken Echo.

---

## Echo alone — what it means

| Layer | Echo-only org |
|-------|----------------|
| **Core** | Full record + pool path |
| **Esi** | Chronicle, vault, Land sync — **no** `/orwd/suggest` (403 or feature off) |
| **Rhino** | History + Land; **hide** explore + suggest (`ForwardEnabled` false) |

---

## Mist & Inum (same pattern)

| Product | Alone | With others |
|---------|-------|-------------|
| **Mist** | Vault sharing, merge room, org grants on existing vaults | + Echo for history; + ORWD for forward on shared vaults |
| **Inum** | Multi-host ToolRef, connector parity, cross-CAD chronicle shape | + Echo per host; + ORWD trains on unified `ooo_events` |

Both use **same Core + Esi**; different **module pins** and **API namespaces**.

---

## Entitlements & billing (Esi)

```
org / user
  → purchased_skus: ["echo", "orwd"] | ["orwd"] | ["echo", "mist"] | …
  → effective_modules: intersection(deploy_ceiling, account_override, sku_pins)
  → capabilities: derived from modules
  → API middleware: requireCapability("orwd_suggest")
  → Rhino session: ooo_endpoint + enabled_capabilities[]
```

Existing hook: `getEffectiveOOOEntitlements()` + `user_ooo_entitlements` — extend with **bundle SKUs**, not only flat module lists.

Feature rings (staff / beta / public) stay **per product key**: `orwd_mvp_ship`, `echo_beta`, `mist_collab`, …

---

## Deploy (still one train)

| Deploy unit | When |
|-------------|------|
| **Esi** (Vercel) | Any product API or entitlement change |
| **Core** (Render test/main) | Record/Land/pool engine change |
| **Plugin** (one `.rhp`, user-facing **Dood**) | All host features; **models** appear from entitlements |

**Not:** separate `ooo-orwd-render` vs `ooo-echo-render`.

**Pairing:** esi-test ↔ ooo-esi-test; prod ↔ ooo-esi-main (unchanged).

---

## Code changes to align (backlog)

| Item | Today | Target |
|------|-------|--------|
| `orwd-setup-model.ts` | `requires_echo: true` | `requires_modules: ["OOO-ORWD-PATTERN-1"]` |
| `orwd-install-script.ts` | Fails if Echo not installed | Fails if ORWD not entitled; **optional** Echo check |
| `requireOooBetaAccess` on `/orwd/*` | beta gate | `requireCapability("orwd_suggest")` |
| `OooRhinoFeature.ForwardEnabled` | `OOO_FORWARD` | ORWD capability from session/entitlements |
| `forward-ship.ts` | “bundled with Echo” | default **combo** SKU; ORWD SKU separate in manifest |
| Module registry | no ORWD module id | add `OOO-ORWD-PATTERN-1` |
| `engine-profiles.ts` | Echo, Moment bundles | register ORWD, Mist, Inum profiles |
| Host model picker | session + local carriers | **v1 shipped** — account pref sync ([ooo-host-model-sync-plan.md](ooo-host-model-sync-plan.md)) |

**Training:** Echo / ORWD does **not** train on Core mesh/pool blobs - chronicle + descriptors + outcomes only.

---

## Summary

**OOO infrastructure should be module + capability based** so Echo, ORWD, Mist, and Inum can ship **alone or in any combination** on the **same** Core and Esi deploy. Products differ by **entitlements, setup, and API namespace** — not by forking the engine onto separate Render apps.

**Echo + ORWD** remains the flagship combo; **ORWD-only** and **Echo-only** are first-class SKUs, not hacks.
