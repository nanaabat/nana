# gos-cli

GOS (Geometry Object Store) client for **any CAD sheet**.

Public product: create an Esi account, pay monthly for GOS Core, Seal files. **No beta invite code.**

**Setup (tryesi):** [/gos/setup](https://tryesi.com/gos/setup) while signed in → run `GosCliSetup`.  
Setup writes private credentials to `~/.esi/gos-credentials.json` (do not share). Zip package has no auth.  
Optional terminal path. Most people use Desk or Desktop instead.

## Local vault folder

The current directory is the vault **working tree**. **`.gos/` owns local history** (tips, moments, status index).  
`gos status` is **cheap** (size + mtime; no full hash unless `--hash`).

```bash
# After official setup, credentials are already on disk. Override only if needed:
# export ESI_WEB_ORIGIN=https://your-esi-host

node packages/gos-cli/bin/gos.js clone --vault <vault_uuid> --dir ./my-vault --web-origin "$ESI_WEB_ORIGIN"
node packages/gos-cli/bin/gos.js init --vault <vault_uuid> --web-origin "$ESI_WEB_ORIGIN"
node packages/gos-cli/bin/gos.js status
node packages/gos-cli/bin/gos.js seal ./model.3dm --label "Massing v1"
node packages/gos-cli/bin/gos.js seal --vault
node packages/gos-cli/bin/gos.js pull --sheet-key model.3dm --out ./restored.3dm
node packages/gos-cli/bin/gos.js pull --vault
node packages/gos-cli/bin/gos.js zip ./tower.3dm --ours <main_tip> --theirs <concurrent_tip> --ops '[{"op":"keep_theirs","object_id":"A"}]'
node packages/gos-cli/bin/gos.js log
node packages/gos-cli/bin/gos.js log --remote
```

See `ooo/docs/gos-local-history.md` and `ooo/docs/gos-zip.md`.

Checkout (browser, signed in): `POST /api/gos/checkout` (no invite).

**G4:** collaborators can Seal; concurrent Seals land on `concurrent-*` lanes.  
**G5 Mode A:** `mode: "host_delta"` for host adapters; Mode B (`sheet_file`) for every CAD without a plugin.  
**Zip:** same-sheet human rejoin; host applies merge first, then `gos zip` Seals post-merge geometry onto main.
