# gos-cli

GOS (Geometry Object Store) client for **any CAD sheet**.

Public product: create an Esi account, pay monthly for GOS Core, Seal files. **No beta invite code.**

## Setup

```bash
export ESI_WEB_ORIGIN=https://your-esi-host
export ESI_ACCESS_TOKEN=<bearer jwt>

node packages/gos-cli/bin/gos.js init --vault <vault_uuid> --web-origin "$ESI_WEB_ORIGIN"
node packages/gos-cli/bin/gos.js status
node packages/gos-cli/bin/gos.js seal ./model.3dm --label "Massing v1"
node packages/gos-cli/bin/gos.js pull --sheet-key model.3dm --out ./restored.3dm
node packages/gos-cli/bin/gos.js log --sheet-key model.3dm --lane main
```

**Local history:** `.gos/` owns refs, moment cache, and working index (`ooo/docs/gos-local.md`).  
`gos status` is cheap (size + mtime only). Use `--verify` to re-hash. `--untracked` scans for new files.

Checkout (browser, signed in): `POST /api/gos/checkout` (no invite).

**G4:** collaborators on the vault can Seal; concurrent Seals from a stale tip land on a `concurrent-*` lane (response `concurrent: true`).  
**G5 Mode A:** host adapters use `mode: "host_delta"` (see `ooo/docs/gos-host-delta-contract.md`). Mode B (`sheet_file`) remains for every CAD without a plugin.
