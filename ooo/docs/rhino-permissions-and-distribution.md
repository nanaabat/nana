# Rhino — Permissions, Licensing & Distribution

Do we need permission from McNeel to build Esi inside Rhino?

**Short answer:** You do **not** need a special partnership or license grant to **develop and ship** a Rhino plugin. The SDK is open for commercial plugins. You **do** need to follow McNeel's terms, respect trademarks, and use normal distribution channels (Package Manager, Food4Rhino, or direct install).

**Not legal advice.** Confirm with counsel before commercial launch.

---

## What McNeel allows (SDK)

The [McNeel Plugin Project License](https://wiki.mcneel.com/rhino/licenseagreements/plugins-projects) (MIT-style) permits:

- Commercial use
- Distribution and sale of plugins
- Modification of SDK sample code

**No pre-approval required** to start development.

You need:

| Requirement | Detail |
|-------------|--------|
| **Rhino for development** | Install Rhino to build and test (RhinoCommon / .rhp) |
| **Testers need Rhino** | GSD students use their own edu/commercial Rhino license |
| **Trademark** | "Rhinoceros" is McNeel's registered trademark — use correctly in marketing |

---

## What you do NOT need permission for (MVP 1)

| Activity | Permission? |
|----------|-------------|
| Build Esi Rhino plugin | No — standard SDK use |
| Hook commands, capture geometry | No |
| Local install for alpha testers | No — direct `.rhp` or installer |
| Run OOO as separate service | No — your backend |
| Charge for Esi later | No McNeel cut — you own licensing (McNeel doesn't run an app store) |

---

## Distribution channels (when you ship)

### 1. Direct install (alpha / GSD pilot)

- Ship installer or `.rhp` to testers
- No McNeel review
- Best for **1A–1F** internal and GSD cohort

### 2. Rhino Package Manager (Yak)

- Publish with `yak push` — requires **Rhino Account** login
- Automated listing — not a partnership negotiation
- Best for public beta and updates (`_PackageManager` in Rhino)
- Docs: [Rhino Package Manager](https://developer.rhino3d.com/en/guides/yak/)

### 3. Food4Rhino

- Upload with Rhino Account
- **Human review** (1–2 business days) — malware/plagiarism check, not product approval
- Best for discoverability in Rhino community

---

## Optional: McNeel license integration (later)

If Esi is **paid software**, you implement **your own** licensing. McNeel does not provide payment or DRM.

Optional integrations:

| System | Requires |
|--------|----------|
| **Cloud Zoo** | Register as issuer; HTTPS callbacks; product setup |
| **LAN Zoo** | Zoo plugin + McNeel **Authenticode certificate** (free, request from McNeel) |

These are for **using McNeel's license manager** — not permission to exist.

---

## GSD / university specifics

| Topic | Action |
|-------|--------|
| **Student Rhino licenses** | Students already have edu Rhino — plugin runs in their install |
| **Site license** | Check GSD/Harvard IT if mass deploy or lab install rules apply |
| **Research pilot** | May need university IRB/ethics only if collecting user research data — not McNeel |
| **Edu outreach** | Optional: contact McNeel education team for visibility — not a blocker |

---

## What is smart (not required for MVP 1)

1. **Join [McNeel Discourse](https://discourse.mcneel.com/c/rhino-developer/3)** — developer forum for technical questions
2. **Follow Rhino developer guides** — command hooks, packaging, signing
3. **Tell McNeel what you're building** (optional) — before public launch; can help with Package Manager visibility, not a gate
4. **Trademark line** — e.g. "OOO for Rhino" not "OOO Rhinoceros"
5. **Privacy** — if OOO cloud stores student models, university data policy applies (separate from McNeel)

---

## MVP 1 checklist

| Step | McNeel permission needed? |
|------|---------------------------|
| 0. OOO core | No |
| 1A. Plugin prototype, capture | No — need Rhino SDK + dev Rhino |
| 1B–1F. Land, persist | No |
| GSD alpha (direct install) | No |
| Package Manager beta | Rhino Account only |
| Food4Rhino listing | Review (standard) |
| Paid Esi + Cloud Zoo | Register as issuer |

---

## Related

- [Rhino Adapter](adapters/rhino.md)
- [GSD Story](gsd-story.md)
- [McNeel Plugin License](https://wiki.mcneel.com/rhino/licenseagreements/plugins-projects)
