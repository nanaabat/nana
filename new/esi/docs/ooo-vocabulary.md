# OOO vocabulary

**OOO** is the memory infrastructure for 2D/3D CAD. **Esi** is the product.  
Canonical UI strings: [`lib/ooo/vocabulary.ts`](../lib/ooo/vocabulary.ts) · Vault/Sheet model: [`lib/ooo/vault-sheet.ts`](../lib/ooo/vault-sheet.ts) · Product hierarchy: [`ooo/docs/echo-sheet-model.md`](../../../ooo/docs/echo-sheet-model.md) (ADR-016).

## Layers

| Layer | Name | Role |
|-------|------|------|
| Engine | **OOO** | Vaults, sheets, moments, Seals, Jump |
| Product | **Esi** | Web, desktop, portfolio where makers work |

## Vault and Sheet (locked)

| Term | Meaning |
|------|---------|
| **Vault** | Project memory container (`project_id` / `vault_id`). Many sheets. Display title renameable (does not rename CAD files). |
| **Sheet** | One CAD file under a vault (sheet name = filename). Bind on open or save. |
| **Vault home** | Optional linked folder (`.ooo/vault.json`). Helps local discovery; the folder is not the vault. |
| **Seal** | Named tip on the active sheet. |
| **Knife** | Same vault, new sheet + new host window. |
| **Fork** | New vault (copy of history). |
| **Trace** | Separate host model (trace-paper overlay). Never use “trace” for CAD files. |

```
Vault  →  (optional vault home folder)
       →  Sheet (.3dm / .rvt / …)
            → moments / Seals / Knife children
```

Id map: Core `project_id` = `vault_id` = Rhino `DocumentSession.ProjectId`. Esi `projects.id` links via `ooo_vault_links`.

## Other OOO terms

| OOO term | Esi surface | Meaning |
|----------|-------------|---------|
| **Commit / moment** | Save / History row | Recorded state on a sheet |
| **Branch** | Branch | Parallel lineage |
| **Merge** | Merge room | Human-reviewed converge |
| **Jump / Land** | Time machine | Move through history (explicit travel) |
| **Chronicle** | Timeline | History of the vault (filter by sheet when known) |
| **Workspace** | Studio | Current working surface |
| **Current** | Now | Active tip on the working sheet |

## Esi features → OOO modules

See `ESI_FEATURES_ON_OOO` in [`lib/ooo/positioning.ts`](../lib/ooo/positioning.ts).

## Engine manifest

`GET /api/ooo/engine-manifest` modules, Echo bundle, vocabulary, positioning.
