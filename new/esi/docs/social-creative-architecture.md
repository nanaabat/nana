# ESI II.I social + creative architecture

Architecture for the creative social profile system (posts grid, Process tab, love/share/repost, DMs, social edges) and the deferred ship items from the social profile release (PR #79).

**Scope of this doc:** how the whole system works today, how deferred pieces plug in, and what is intentionally out of scope on the web.

**Related:** `morpho-vocabulary.md`, `esi-mvp-activity-and-sharing-design.md`, `PROMOTE_TO_ESI_MAIN.md`, `PRODUCTION_PREVIEW.md`.

---

## 1. System context

```mermaid
flowchart TB
  subgraph Clients
    Explore["Explore shell<br/>layout=side"]
    Portfolio["Portfolio frame<br/>layout=stacked"]
    PublicU["/u/handle<br/>public profile"]
  end

  subgraph Next["Next.js app (new/esi)"]
    API["Route handlers<br/>/api/moments, /api/ii1/*, /api/messages,<br/>/api/social/*, /api/public/profile"]
    Morpho["Morpho mappers<br/>moment ↔ Ii1Post"]
    Share["Share intents<br/>lib/social/share-links"]
    Notify["after() notifiers<br/>Resend + optional browser Notification"]
  end

  subgraph Supabase["Supabase"]
    Auth["auth.users"]
    Profiles["esi_profiles"]
    Moments["esi_profile_moments"]
    Stamps["esi_moment_process_stamps<br/>+ esi_moment_process_options"]
    Engage["likes / saves / reposts"]
    Edges["esi_social_edges"]
    DMs["esi_dm_threads<br/>esi_dm_messages"]
    Prefs["user_preferences"]
  end

  subgraph External
    Resend["Resend mailer"]
    SocialWeb["WA / LI / X / IG web"]
    Vercel["Vercel aliases<br/>p4x2q8 → tryesi.com"]
  end

  Explore --> API
  Portfolio --> API
  PublicU --> API
  API --> Morpho
  API --> Share
  API --> Notify
  API --> Profiles
  API --> Moments
  API --> Stamps
  API --> Engage
  API --> Edges
  API --> DMs
  API --> Prefs
  API --> Auth
  Notify --> Resend
  Share --> SocialWeb
  Notify -.->|"no Render worker<br/>for II.I DMs"| External
  Vercel -.->|"manual promote workflow"| PublicU
```

### Runtime roles

| Layer | Role |
|-------|------|
| Next.js App Router | UI shells, APIs, Morpho card model, share menu, DM UI |
| Supabase Auth + Postgres | Identity, RLS, durable social graph + content |
| Service role (`lib/db/*`) | Server-side reads that need join/count across RLS boundaries (explore feed, DM participant checks, public repost merge) |
| Resend | Email on new platform DMs (same pattern as Beta Lounge / team chat) |
| Browser `Notification` | In-session DM alerts when the Messages surface has permission (not Web Push) |
| Vercel | Admin beta (`p4x2q8.tryesi.com`) and production (`tryesi.com`) aliases |
| Render | **Not used** for II.I social notify — OOO Core only |

---

## 2. Surfaces and layouts

| Surface | Entry | Profile chrome | Create post |
|---------|-------|----------------|-------------|
| Explore | `/explore`, `/explore/profile` | `Ii1DesktopShell`, `Ii1ProfileView layout="side"` | `/explore/create` |
| Portfolio | `/portfolio/profile` | `PortfolioIi1Frame`, `layout="stacked"` | `/portfolio/post` |
| Public | `/u/[handle]` | Same II.I card language via public API; owner may see private panels | N/A |

Shared components: `Ii1ProfileView`, `Ii1PostCard` / `Ii1PostGrid`, `Ii1ShareMenu`, `Ii1ProfileMessages`, `Ii1SocialGraph`.

Tabs on profile: **Posts** (grid) · **Process** (relation-aware) · **Saved** (owner-only) · **Messages** (owner-only).

**Privacy:** Saved and Messages tabs are visible only to the profile owner. Viewers may still send a DM via the Message CTA (composer), but must never see the owner's inbox or Saved tab. APIs: `GET /api/social/[handle]/saved` and `GET /api/social/[handle]/messages` return **401** (anon) / **403** (non-owner).

---

## 3. Data model

### 3.1 Profiles and moments (shipped)

```
esi_profiles
  user_id PK → auth.users
  handle, display_name, bio, tagline, avatar_url
  studio_note, default_vault_visibility          ← owner-only
  onboarding_complete, pulse_public, pulse_note
  pinned_project_ids[], avatar_object_position

esi_profile_moments
  id, user_id, kind ∈ {media, project, live, behind}
  visibility ∈ {public, private}
  caption, project_id?, media_url?, media_kind?, media_object_position
  created_at
```

**Canonical runtime tables are `esi_*`.** Legacy `user_profiles` / `profile_moments` are superseded.

### 3.2 Process stamps (deferred → this build)

UI already models a **horizontal stamp strip** with **vertical BTS options** (`Ii1ProcessStamp` in `lib/morpho/post-formats.ts`). Until this schema, production moments mapped to a **single stamp** (`COMPLETE` or `BTS`); multi-stamp timelines existed only in `II1_DEMO_POSTS` and caption text.

```
esi_moment_process_stamps
  id uuid PK
  moment_id uuid → esi_profile_moments ON DELETE CASCADE
  sort_order int NOT NULL          -- horizontal position
  label text NOT NULL              -- SKETCH / BUILD / COMPLETE / …
  face_media_url text              -- face of the stamp (null → inherit moment.media_url)
  face_media_kind text             -- image | video | photo (normalized in app)
  created_at

esi_moment_process_options
  id uuid PK
  stamp_id uuid → esi_moment_process_stamps ON DELETE CASCADE
  sort_order int NOT NULL          -- vertical scrub; 0 is typically the face
  label text                       -- COMPLETE / BTS / studio variant
  media_url text NOT NULL
  media_kind text
  created_at
```

**Invariants**

- A moment may have 0..N stamps. Zero stamps → mapper falls back to single-stamp from `media_url` (backward compatible).
- Option `sort_order = 0` should match the stamp face when both exist.
- Public read: stamps/options visible iff parent moment `visibility = 'public'` and author `onboarding_complete`.
- Owner write: only `auth.uid() = moment.user_id` (enforced in API + RLS).

### 3.3 Engagement and edges (shipped)

| Table | Meaning | Public exposure |
|-------|---------|-----------------|
| `esi_profile_likes` | Post “love” (viewer → target_id) | Owner-only RLS; no public counts |
| `esi_profile_saves` | Saved tab bookmarks | Owner-only |
| `esi_profile_reposts` | Reshare edge | Own select RLS; explore merge via service role |
| `esi_social_edges` | `following` / `friend` / `hater` / `lover` person→person | Counts public; **followers** = distinct incoming `following` OR friend\|hater\|lover (usernames public, **no kind**); **following** usernames public; friend/hater/lover member lists 403 |
| `esi_social_followers_public` | View: distinct followers without `edge_type` | Public list source (never leaks H/L/F bucket) |

### 3.4 DMs (shipped)

```
esi_dm_threads (user_a < user_b unique pair)
esi_dm_messages (thread_id, sender_id, body ≤ 4000)
```

Participant-only. App logic uses service role with explicit participant asserts (`lib/db/esi-dms.ts`) — same pattern as other ESI server modules; **never** expose thread IDs to non-participants.

### 3.4b Line (public short text + Inbox)

| Surface | What |
|---------|------|
| **Ship a Line** | Public ≤280 char post (`esi_ii1_lines`); Lines tab + profile Lines; never Explore photo feed |
| **Send a Line** | Private DM (`/api/messages`); share `/m/{id}` into thread; reactions |
| **Time Machine hook (thin)** | Body may end with `/projects/{id}?tab=chronicle…`, `/u/…/vaults/{id}`, or `/m/{id}`. Chronicle CTA `Ship a Line` prefills via `/explore/line?surface=lines&ship=1&seed=…` (`lib/ii1/line-work-ref.ts`). No reply graph yet; quote = paste path in body. |

### 3.5 Public vs private boundary

| Allowed on public APIs / `/u/*` | Never on public |
|--------------------------------|-----------------|
| Handle, display name, bio, tagline, avatar, public pulse (if enabled) | `studio_note`, vault defaults, private moments |
| Public moments (+ process stamps shaped by viewer relation) | DM bodies, thread lists, **Saved** ids of other users |
| Social **counts** (incl. followers); following + **followers** **usernames** (no kind) | Friend / hater / lover **member lists**; Messages / Saved tabs |
| Public projects feed slice | Dashboard prefs, likes/saves sets of other users |

Gate: `lib/social/public-profile-filter.ts` + leak detect on `/api/public/profile/[handle]`.

### 3.6 Followers = following OR stance (Lovers + Friends + Haters)

**Followers** is the public aggregate of distinct people with an incoming `following` edge **or** any stance edge (`lover` OR `friend` OR `hater`). Follow is the primary graph edge; stance is a relation overlay for feed lens. The aggregate is **not** a separate edge type stored in the DB.

| Surface | Behavior |
|---------|----------|
| Count | `followers` = distinct `from_user_id` with incoming `following` OR stance |
| List | `GET /api/social/[handle]/followers` → `{ handle, displayName, avatarUrl? }[]` (never `edge_type` / kind) |
| Friends / Haters / Lovers | Counts only; `GET .../members/{kind}` → **403** |
| Following | Outgoing follows; usernames allowed (unchanged) |

SQL contract: view `esi_social_followers_public` (`profile_user_id`, `follower_user_id`, `first_marked_at`) has no `edge_type` column. Apply migration `20260723120000_esi_social_followers_include_following.sql` on prod Supabase (`etboiirlkvsrlfgwwsaj`) so the view includes `following`; until then the app falls back to an edges query that still omits kind from the JSON response.

### 3.7 Relationship-aware feed matrix

When the signed-in viewer has a stance toward an author, Explore and profile shape that author's content:

| Viewer → Author | Feed from that author |
|-----------------|------------------------|
| **Lover** | Full public posts + **full** process boards (`full_process` / devoted lens) |
| **Friend** | Public posts + **light** process (first stamp teaser) (`light_process` / circle lens) |
| **Hater** | Sparse / muted — **posts only**, process stripped (`posts_only` / counterview lens) |
| **None / following-only / public** | Standard public posts; no owner-only tabs; Process tab hidden for non-owners |

Implementation: `lib/social/relationship-feed.ts` (`relationFeedTier`, `applyRelationLensToPost`, `shapeExploreFeedForViewer`) wired from `lib/db/explore-feed.ts` and `Ii1ProfileView` / `PortfolioFeed`.

---

## 4. Request flows

### 4.1 Create post → public feed

```mermaid
sequenceDiagram
  participant U as Creator UI<br/>Ii1CreatePost
  participant M as POST /api/moments
  participant DB as esi_profile_moments<br/>+ process stamps
  participant F as Explore feed

  U->>M: multipart caption, file, visibility,<br/>process JSON (+ optional stamp media)
  M->>M: auth, ensureProfile, size cap
  M->>DB: insert moment
  M->>DB: insert stamps + options (if provided)
  alt visibility = public
    M->>DB: onboarding_complete = true
  end
  M-->>U: { moment }
  U->>F: navigate Explore / dashboard
  F->>DB: listExploreFeedItems (public moments + projects + reposts)
```

**Write path details**

1. Caption required; media optional (≤ 2 MB; currently stored as data URL in `media_url` — same as PR #79).
2. `process` FormData field: JSON array of `{ label, faceMediaUrl?, faceMediaKind?, options?: [{ label, mediaUrl, mediaKind }] }`.
3. If only labels are sent (create UI default), each stamp is stored with `face_media_url` null → read path inherits moment main media.
4. Kind: media file present → `media`; explicit `behind` still supported for BTS-only publishes / comment-as-behind.

### 4.2 Process tab (read)

```
moments (owner or public list)
  → load stamps/options for those moment ids (batch)
  → attach to PortfolioFeedMoment.processStamps
  → momentToIi1Post builds Ii1Post.process[]
  → Process tab filters posts where process.length > 1 OR kind=behind
```

Posts tab continues to show all public (or owner) moments as cards; Process tab is the scrubbing boards.

### 4.3 Love / Share / Repost

| Action | API | Storage | Notes |
|--------|-----|---------|-------|
| Love | `POST /api/ii1/engagement` `{ kind: "like" }` | `esi_profile_likes` | Distinct from social edge `lover` |
| Save | same `{ kind: "save" }` | `esi_profile_saves` | Saved tab |
| Repost | `POST /api/ii1/repost` | `esi_profile_reposts` | `assertCanRepost`; feed id `repost:{userId}:{targetId}` |
| Share | client-only | — | Permalink `/u/{handle}#ii1-post-{id}` + share targets |

### 4.4 DM send → notify

```mermaid
sequenceDiagram
  participant S as Sender
  participant API as POST /api/messages/[threadId]
  participant DB as esi_dm_messages
  participant After as after()
  participant Mail as Resend
  participant Peer as Recipient inbox

  S->>API: { body }
  API->>API: auth + participant check + sanitize
  API->>DB: insert message, bump thread.updated_at
  API-->>S: 201 { message }
  API->>After: queue notify (non-blocking)
  After->>After: resolve peer email (auth.admin)
  After->>After: honor system_notifications pref (default on)
  After->>Mail: sendChatEmailNotify-style DM mail
  Mail->>Peer: email with deep link to Messages
```

**Push strategy (pragmatic)**

| Mechanism | Status |
|-----------|--------|
| Email via existing Resend + `after()` | **Ship** — mirrors lounge/team chat; no Render worker |
| Browser `Notification` while Messages UI is open / opted-in | **Ship light** — reuse `lib/chat/browser-notifications.ts` patterns in `Ii1ProfileMessages` |
| Web Push (service worker + VAPID + push subscription table) | **Phase 2** — no infra today |
| Render worker queue | **Not justified** — volume is 1:1 DMs; Next `after()` is enough |

### 4.5 Share to Instagram / WhatsApp / LinkedIn / X

```mermaid
flowchart LR
  Menu[Ii1ShareMenu] --> Targets[buildShareTargets]
  Targets --> Copy[copy permalink]
  Targets --> Native[navigator.share]
  Targets --> WA[wa.me text]
  Targets --> LI[linkedin share-offsite]
  Targets --> X[twitter intent]
  Targets --> IG[instagram_story strategy]
  IG --> TryFiles{Files + Web Share<br/>on mobile?}
  TryFiles -->|yes| NativeFiles[share image/file]
  TryFiles -->|no| ClipOpen[clipboard + open IG / story-camera intent]
```

---

## 5. Instagram Stories — honest web architecture

### Reality

- **There is no official web API** that posts into another user’s Instagram Stories the way the native IG app does.
- Meta’s **Sharing to Stories** APIs are **native mobile SDK** features (iOS/Android) that require a Facebook App ID, domain/app verification, and typically a Meta partnership / app review for production.
- Opening `https://www.instagram.com/` from desktop **cannot** prefill a Story sticker or media.
- Unofficial URL schemes (`instagram://story-camera`) may open the camera on some devices but **do not reliably accept web-origin media** and must not be treated as a contract.

### Best real architecture (what we ship)

| Tier | Behavior | When |
|------|----------|------|
| **A. Structured share target** | Channel `instagram_story` with explicit `strategy` metadata (`web_share_file` \| `clipboard_open` \| `mobile_intent`) | Always |
| **B. Web Share Level 2** | If `navigator.canShare({ files })` and we have a post image blob/URL, offer file share — Android often routes to IG | Mobile browsers that support it |
| **C. Clipboard + open** | Copy permalink (and optional “Add this link to your Story” copy); open IG web or `instagram://story-camera` on mobile UA | Default / fallback |
| **D. Future native bridge** | Desktop/Electron or future Cap/RN shell calls Meta Stories SDK | Out of scope for pure web |

**Do not claim** “Post to Instagram Story” as a completed publish action on web. UI copy must stay honest: *Link copied — paste into your Instagram Story* (or *Share sheet opened* when Level 2 succeeds).

### Meta Graph / Content Publishing

Instagram Content Publishing API can publish **feed/reels** for **Business/Creator** accounts the app manages — **not** arbitrary user Stories from ESI’s web client. That path needs OAuth, Business Login, and account linking → **phase 2 / partnership**, not this deferred ship.

---

## 6. Security

### Isolation rules

1. **Public profile ≠ dashboard.** `/api/public/*` and `/u/[handle]` never return studio notes, prefs, DM threads, or private moments.
2. **IDOR:** Every DM/moment mutation checks `auth.uid()` ownership or thread participation **in application code** even when using service role.
3. **RLS:** Enabled on all social tables; service role is a deliberate server escape hatch, not a client capability.
4. **Social list privacy:** friend / hater / lover member lists return **403**; followers list is public **without kind**; following lists usernames.
5. **Owner-only tabs:** Saved and Messages profile surfaces + `/api/social/[handle]/saved|messages` are **401/403** for non-owners.
6. **Rate limit** public profile reads.
7. **Leak detector** rejects public payloads containing private keys.
8. **Followers API** must never return `edge_type`, `kind`, or H/L/F labels.

### Threats explicitly rejected

- Guessing `/dashboard` URLs from a public handle to read private vault/studio data.
- Enumerating DM threads by UUID without participation.
- Inflating public “love” counts from anon (counts not public today).

---

## 7. What ships in-app vs external services

| Capability | In-app | External |
|------------|--------|----------|
| Grid posts, Process scrub UI | Yes | — |
| Multi-stamp persistence | Yes (new tables) | Supabase |
| Love / save / repost | Yes | Supabase |
| Share intents | Yes | Destination sites |
| IG Stories native compose | **No (web)** | Meta SDK / partnership |
| DM email | Yes (`after` + Resend) | Resend |
| Web Push | No (phase 2) | Push provider later |
| Promote tryesi.com | Workflow | Vercel alias |

---

## 8. Migration / rollout

### Migrations

1. Apply `esi_moment_process_stamps` + `esi_moment_process_options` (+ RLS) on **test** then **main** Supabase before relying on Process tab in prod.
2. Apply `esi_social_followers_public` view (+ followers index), including `20260723120000_esi_social_followers_include_following.sql` so Follow edges count, on **test** then **main** before relying on the followers view path (app has edges fallback that also includes `following`).
3. Prod project reminder: `etboiirlkvsrlfgwwsaj`. Run SQL manually if CI does not auto-apply (see `docs/supabase-migrations-before-release.md`).

### Compatibility

- Old moments with **no stamp rows** still render (single stamp from `media_url`).
- Create UI may send labels-only process; read path fills faces from main media.
- No feature flag required for stamps — empty process is equivalent to pre-ship behavior. Optional env gate is unnecessary for beta.

### Promote path

1. Merge PR(s) to `main` → deploy admin beta `p4x2q8.tryesi.com` (`esi-web-deploy-main.yml`).
2. Apply migrations on prod Supabase.
3. QA on `p4x2q8`.
4. Run GitHub Actions **Promote to tryesi.com (production)** (`esi-promote-to-production.yml`).

---

## 9. Out of scope / phase 2

| Item | Why deferred |
|------|----------------|
| Official IG Stories publish from web | Meta native SDK / partnership only |
| Instagram Content Publishing for user Stories | Not available for third-party user Stories on web |
| Web Push + service worker + VAPID | No subscription store or SW in ESI today |
| Render worker for DM fanout | Unnecessary at 1:1 volume |
| Threaded comments table | Comments still create `behind` moments |
| Public like/repost aggregates | RLS + product choice; not in this deferred list |
| Moving media off data-URLs to `moment-media` bucket | Storage follow-up; keep create path stable |
| Electron/native Stories bridge | Separate desktop track |

---

## 10. Key code map

| Concern | Path |
|---------|------|
| Moment CRUD | `app/api/moments/route.ts`, `lib/db/profiles.ts` |
| Process stamps DB | `lib/db/process-stamps.ts` (new) |
| Card model | `lib/morpho/post-formats.ts`, `lib/morpho/moment-to-ii1.ts` |
| Share | `lib/social/share-links.ts`, `components/feed/Ii1ShareMenu.tsx` |
| DMs | `lib/db/esi-dms.ts`, `app/api/messages/**` |
| DM notify | `lib/social/dm-notify.ts` (new), wired from messages route `after()` |
| Public filter | `lib/social/public-profile-filter.ts` |
| Edges | `lib/db/social-edges.ts`, `lib/social/relationship-feed.ts`, `lib/social/relationship-types.ts` |
| Followers | `GET /api/social/[handle]/followers`, view `esi_social_followers_public` |
| Owner privacy | `GET /api/social/[handle]/saved`, `GET /api/social/[handle]/messages` |
| Promote | `.github/workflows/esi-promote-to-production.yml` |

---

## 11. Deferred checklist (this initiative)

| # | Item | Architecture verdict | Build target |
|---|------|----------------------|--------------|
| 1 | Official IG Stories | Impossible as native compose on web; structured intents + Web Share files + clipboard fallback | Improve share layer + honest UX |
| 2 | Multi-stamp process DB | First-class child tables + create/read wiring | Schema + API + Process UI |
| 3 | Push/email on new DMs | Email via Resend/`after()`; browser notify light; Web Push later | Email + optional browser notify |
| 4 | Promote to tryesi.com | Existing workflow after merge + migration | Run when QA ready |
