# Local folders and vaults

Desk model: **Clone / Open / Pull / Seal dirty** (no Bind). See [CLONE_VAULT_REDESIGN.md](./CLONE_VAULT_REDESIGN.md) for the full verb table and on-disk contract.

## Short mapping

| GitHub | Desk |
|--------|------|
| Clone | **Clone vault…** (empty folder + tip sheets + `.ooo/vault.json`) |
| Open existing clone | **Open vault folder…** |
| Pull | **Pull vault** (sha skip; Take cloud on conflict) |
| Commit + push | **Seal** / **Seal dirty** |
| Checkout file | **Open Exact** / Land |

Files on disk are the working source of truth. The vault is the cloud identity. No silent two-way sync. Seal never Lands geometry.
