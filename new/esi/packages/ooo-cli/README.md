# `ooo` CLI

**Optional.** OOO is how we describe vaults, commits, and Chronicle; **Esi** (web + desktop) is the main product. Install this CLI only if you want **terminal or script** workflows — designers can ignore it.

Local anchor for **OOO** (Esi Time Machine): creates `.ooo/config.json` in the current directory so **web** and **desktop** can agree on which **vault** a folder belongs to.

## Install (from repo)

```bash
cd packages/ooo-cli
npm install -g .
```

Or run without global install:

```bash
node bin/ooo.js help
node bin/ooo.js init --web-origin https://esi-test.vercel.app
```

## Commands

- `ooo init [--web-origin <url>]` — write `.ooo/config.json` (does not overwrite). Includes `bundle_id` (`OOO-ECHO-r1`), `bundle_revision`, and `echo_components`; see `docs/ooo-bundle-revisioning.md`.
- `ooo version`
- `ooo help`

Set `vault.id` in the JSON after you create a vault on the web, or link via Esi Desktop.

See `docs/ooo-vocabulary.md` for **Vault**, **Jump**, **Chronicle**, etc.
