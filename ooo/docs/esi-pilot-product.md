# Esi Pilot Product — Version Previews, Video Replay, Public Profiles, Stripe, Analytics

Product plan for Esi (web + desktop): lightweight version storage, public portfolio with paywall, and usage analytics.  
**OOO Core keeps full memory; Esi keeps display, access control, and business layer.**

Related: [Pilot Knowledge Ladder](pilot-knowledge-ladder.md) · [Pilot Readiness Tests](pilot-readiness-tests.md) · [ADR-012 Esi binding](decisions/012-vault-binding-and-esi.md) · [Storage](storage.md)

---

## Principle

| Layer | Stores | Does not store (pilot) |
|-------|--------|-------------------------|
| **OOO Core** | Full record log, geometry pool, exact replay | Public URLs, payments, video |
| **Esi** | Auth, ACL, previews, videos, profiles, billing, analytics | Authoritative 3D (references Core) |

Full 3D never has to live on Esi CDN for portfolio — only **derivatives** (images, low-poly, video) plus **metadata** to link back to `record_id` for entitled viewers with Rhino + access.

---

## 1. Version snapshots on Esi (not full 3D)

### What to save per history moment

A **VersionCard** — one row per record (or per named marker), generated async after submit:

```
VersionCard
├── record_id, timeline_id, project_id
├── timestamp, label, actor (display name)
├── change_summary[]          ← from OOO record (MOVED, CREATED, …)
├── command_label             ← "Move", "Trim", …
├── stats
│   ├── entity_count
│   ├── bounds_aabb           ← project-wide bounding box
│   └── thumbnail_url         ← 1280×720 WebP on Esi blob store
├── preview_mesh_url?         ← optional decimated glTF (≤500KB), not pool-quality
├── video_segment_url?        ← link to replay clip (see §2)
└── visibility: private | unlisted | public
```

**Not stored on Esi:** full `sha256` pool blobs, complete Configuration JSON, `.3dm`.

### How previews are built

```
Rhino submit_record → OOO Core
       │
       └── webhook / queue → Esi worker
              ├── pull_configuration(record_id)  [server-side, entitled]
              ├── render thumbnail (viewport or headless)
              ├── optional: decimate → glTF preview
              └── write VersionCard + upload assets to Esi CDN
```

**MVP shortcut:** thumbnail only on Land milestones or every N records (e.g. every 5th, or user clicks “Publish moment”).

### Why this fits the knowledge ladder

| Level | VersionCard carries |
|-------|---------------------|
| L2 States | `record_id`, timestamp |
| L3 Events | label, command, change_summary |
| L4 Decisions | optional user note / marker name |
| L1 Geometry | thumbnail + optional low-poly — **not** exact Land source |

Exact Land still requires OOO pool + connector for entitled users.

---

## 2. Video replay on Esi

### What “video replay” means

A **scrubbable timelapse** of the design story — not a replacement for Land.

| Format | Use |
|--------|-----|
| **MP4 (H.264)** | Public embed, profile gallery, social |
| **Frame strip + manifest** | Web player scrub sync’d to `record_id` |
| **Optional WebM** | Web-only quality |

### Pipeline

```
1. User clicks "Export replay" OR auto on "Publish project"
2. Esi job:
   - List history (GET /history) for timeline
   - For each key record (or every N): pull_configuration → render frame
   - ffmpeg stitch → MP4
   - Upload to Esi CDN; attach to ProjectPortfolio
3. Player: timeline scrub jumps to record_id; shows VersionCard label
```

**Length cap (pilot):** e.g. 60 s or 50 keyframes — avoids runaway render cost.

**Desktop + web:** same URL — `<esi-player project=… video=…>` embed; desktop app = webview or native player with same manifest.

### Public profile

```
PublicProfile (user)
├── display_name, bio, avatar
├── stripe_connect? / subscription_tier
└── portfolios[]
      ├── project_title, teaser_thumbnail
      ├── public_video_url
      ├── visibility: public | subscribers_only | private
      └── price_tier? (see §3)
```

---

## 3. Stripe — $20/month and tax

### Recommended model (pilot)

**Esi Pro — $20/month (creator tier)**  
Pays to **publish** portfolio + video replay + public profile. Viewing **own** work is free; **public** gallery is the upgrade.

Alternative later: **Viewer pass** $20/mo for all public archives (Netflix-style) — harder; start with creator Pro.

### Pricing math (USD, illustrative)

| Line | Amount |
|------|--------|
| List price | **$20.00** / month |
| Stripe fee (2.9% + $0.30) | −$0.88 |
| **Net before tax** | **~$19.12** |

**Sales tax / VAT:** use **Stripe Tax** — tax calculated by customer location, added on checkout (typical B2C SaaS: tax on top of $20, remitted by Stripe Tax where enabled). Do not hard-code one rate; US states + EU VAT differ.

**What to implement:**

| Piece | Stripe product |
|-------|----------------|
| Checkout | **Stripe Checkout** or **Payment Element** |
| Subscription | **Price** `price_…` recurring monthly $20 |
| Tax | **Stripe Tax** `automatic_tax: { enabled: true }` |
| Customer portal | **Customer Portal** (cancel, update card) |
| Webhooks | `checkout.session.completed`, `invoice.paid`, `customer.subscription.deleted` |
| Entitlement | Esi DB: `user.subscription_status` → gates `visibility: public` |

**Revoke access (aligns with pilot kill switch):**

- Admin disables user → subscription cancelled + `public` portfolios → `private` immediately  
- Webhook `subscription.deleted` → strip public URLs (CDN objects can remain but 403 without entitlement)

### Payout note

If later **creators sell access to their own archive** (marketplace), add **Stripe Connect** — out of scope for first 5–50 pilot; use single **Esi Pro** SKU first.

---

## 4. Analytics — what to measure

**Goal:** know what to improve (trust, habit, friction) without storing geometry or violating privacy.

### Event schema (v1)

All events: `event`, `timestamp`, `user_id`, `org_id`, `project_id`, `session_id`, `connector`, `engine_profile`.  
**Never:** mesh bytes, full record JSON, `.3dm` paths in third-party sinks.

#### Connection & session

| Event | Fields | Question |
|-------|--------|----------|
| `connect.started` | source: auto \| manual | Do they connect? |
| `connect.succeeded` | project_id, endpoint: local \| esi | |
| `connect.failed` | reason | |
| `session.opened` | doc_bound: bool | |
| `session.closed` | duration_min, records_created | |

#### Core product (Rhino)

| Event | Fields | Question |
|-------|--------|----------|
| `record.submitted` | command, channels[], entity_delta_count | Command histogram |
| `land.started` / `land.completed` | record_id, duration_ms, ok, error? | Trust (A3) |
| `land.wrong_reported` | record_id, user_note | Critical trust failures |
| `history.panel.opened` | | Habit (B1) |
| `history.refreshed` | row_count | |
| `branch.forked` | mode: explore \| merge, depth | Step 2 pull |
| `branch.merged` | target: parent \| main, hops | Marriage usage |

#### Esi web / desktop

| Event | Fields | Question |
|-------|--------|----------|
| `timeline.viewed` | record_id? | |
| `version_card.clicked` | | |
| `video.replay.started` / `completed` | watch_pct | Portfolio engagement |
| `profile.viewed` | owner_id, viewer_entitled: bool | |
| `checkout.started` / `completed` | plan: pro_monthly | Conversion |

### Dashboards (internal)

| Dashboard | Metrics |
|-----------|---------|
| **Trust** | land success rate, wrong_report count, p95 land duration |
| **Habit** | DAU, history opens/session, lands/session |
| **Commands** | top 20 commands, branch/marriage adoption |
| **Connect** | auto-connect rate, connect failures |
| **Revenue** | MRR, churn, trial→paid (when Stripe live) |
| **Portfolio** | public publishes, video exports, profile views |

### Pilot cohort (5–50)

- **Phase A:** log to Esi Postgres + nightly aggregate (no external analytics yet)  
- **Phase B:** PostHog / Plausible for web only (privacy-friendly) — optional  
- **Phase C:** product alerts — Slack when `land.wrong_reported` or land success &lt; 95%

---

## 5. Access model (ties to 1F + invite codes)

```
Pilot invite code → Esi account → project (private)
       │
       ├── Free tier: timeline + thumbnails (private)
       │
       └── Pro $20/mo → public profile + video replay + paywalled gallery
```

| Asset | Free tester | Pro (public) |
|-------|-------------|--------------|
| Full memory (Rhino Land) | Yes, entitled via JWT | Same |
| VersionCard thumbnails | Private | Public URL |
| Video replay | Private gen | Public embed |
| Public profile | Hidden | esi.app/@handle |

**Kill switch:** revoke JWT + downgrade subscription → public assets 403 within minutes.

---

## 6. Build phases (order)

| Phase | Ship | Depends on |
|-------|------|------------|
| **P0** | Analytics events v1 from connector + Esi web | Gate 4 Esi mirror |
| **P1** | VersionCard thumbnails on Timeline | Hosted Core + worker |
| **P2** | Video export job (manual trigger) | P1 |
| **P3** | Public profile page (web) | P1 |
| **P4** | Stripe Pro $20 + Stripe Tax | P3 |
| **P5** | Desktop profile + same player | P3 |
| **P6** | Viewer paywall (optional) | Connect or second SKU |

**Do not block 1F Trust** on P1–P4. Internal 1F = Rhino trust only.  
**GSD cohort with public portfolio** = P0 + P1 minimum; Stripe when first paid beta.

---

## 7. Technical checklist for Esi team

### Version previews
- [ ] `VersionCard` table + S3/CDN paths  
- [ ] Post-submit webhook from Core or connector  
- [ ] Thumbnail renderer (Rhino worker or headless service)  
- [ ] Timeline UI: thumbnail per row  

### Video replay
- [ ] Export job queue + ffmpeg  
- [ ] `replay_manifest.json` (frame → record_id)  
- [ ] Embedded player component (web + desktop)  

### Stripe
- [ ] Product + Price $20/mo  
- [ ] Stripe Tax enabled  
- [ ] Checkout + Customer Portal  
- [ ] Webhooks → entitlements  
- [ ] Feature flag `can_publish_public`  

### Analytics
- [ ] `analytics_events` table or event bus  
- [ ] Connector batch emit (connect, record, land)  
- [ ] Internal dashboard: trust + commands + connect  
- [ ] Privacy policy + opt-out for research cohort  

### Security
- [ ] Public assets never leak private `project_id`  
- [ ] Signed CDN URLs for subscriber-only video  
- [ ] Revoke propagates to CDN entitlements  

---

## 8. Open decisions (need your call)

1. **$20/mo — who pays?** Creator Pro (recommended) vs viewer subscription vs both  
2. **Auto thumbnail every record vs on-demand?** Cost vs richness  
3. **Video: auto on save or manual “Publish replay”?**  
4. **Public profile: one project or portfolio of many?**  
5. **Tax: prices shown tax-inclusive or + tax at checkout?** (Stripe Tax supports both; US often + tax)

---

## Summary

| You want | Approach |
|----------|----------|
| Versions on Esi without full 3D | **VersionCard** — metadata + thumbnail (+ optional low-poly) |
| Video replay | Frame render per key record → MP4 + scrub manifest |
| Public profile web + desktop | Same CDN URLs; shared player |
| $20/month + tax | **Stripe Subscription + Stripe Tax**; ~$19.12 net before tax per sub |
| Feature analytics | **Event schema v1** — connect, commands, land, branch, panel |
| Kill / invite-only | JWT + subscription entitlements; revoke disables public |

OOO remains the **memory of truth**; Esi becomes the **showcase, access control, and business layer** on top.
