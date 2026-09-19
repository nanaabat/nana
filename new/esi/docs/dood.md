# Dood on Esi

Canonical naming: [`ooo/docs/dood.md`](../../../ooo/docs/dood.md).

Esi (this site) sells accounts and models. The CAD download is **Dood**, not Echo Setup.

| Host | Models inside Dood |
|---|---|
| tryesi / p4x2q8 | Echo only |
| esi-test / local | Echo plus Orwrd, Mist, Inum, Trace when entitled |

Model pages (`/echo`, `/models/*`) explain **usage**. Install lives at `/dood` (Desk at `/desk`).

## Install (same Rhino path as old Echo Setup)

1. Browser downloads a tiny `Dood-v{version}-*.cmd` from `/api/ooo/setup`.
2. Running the .cmd bootstraps the parking permit, then installs CAD hosts.
3. **Rhino** uses the mature McNeel Plug-ins folder + registry-first register (shared with `/api/rhino/setup`), not `ProgramData\Esi\Echo`.
4. Setup version follows `ECHO_SETUP_VERSION`. The UTF-16 marker inside `Ooo.Rhino.rhp` is `RHINO_PLUGIN_MARKER_VERSION` (may lag until the rhino-beta zip is rebuilt).

## Echo parity (what still works after Dood install)

Same binary and session stack as old Echo Setup:

| Capability | How |
|---|---|
| Sign-in / parking permit | `~/.esi` + `POST /api/echo/device-lease` |
| DoodConnect (`dc`) | Bind this sheet to a vault (create or join) |
| DoodSeal (`ds`) | Name the Working tip |
| Dood panel | Seals page with nested moments; click a Seal to open its moments layer |
| Chronicle | Sync on Connect / Seal / Save |
| Vault link | Esi <-> Core project id (same as before) |

Commands: `Dood` (panel), `DoodConnect` (`dc`), `DoodSeal` (`ds`). Install hub is `/dood`.

Parking permit: `POST /api/echo/device-lease` after first link. See Law 8.
