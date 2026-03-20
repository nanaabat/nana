# Esi â€” Detailed workflows & algorithms (planning)

**Status:** Planning only â€” **specification for smooth end-to-end behavior.**  
**Purpose:** Document **every major workflow** and the **algorithms** (decision logic, ordering, failure handling) so implementation can be consistent and the experience feels **smooth**, not brittle.

**Related:** `esi-mvp-technical-spec.md` Â§6 (API sketch), `esi-desktop-learnings-last-2-days.md`, `esi-mvp-state-versioning-restore-and-compare.md`, `esi-mvp-from-project-init-to-memory-and-branches.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-manifest-schema-and-storage-references.md`, `esi-mvp-lanes-tags-lineage-data-model.md`, `esi-mvp-web-ui-state-machine.md`, `esi-mvp-sync-client-state-machine.md`.

---

## Part A â€” Principles for â€œsmoothâ€

| Principle | What it means in product |
|-----------|---------------------------|
| **One clear next action** | After each success, UI shows the single best next step (e.g. after create project â†’ â€œAdd first commitâ€ or open sync). |
| **No dead ends** | Empty project page always explains *why* itâ€™s empty and *one* CTA. |
| **Predictable commit path** | Same mental model: pick project â†’ record moment â†’ confirm â†’ see timeline update. |
| **Fail soft, recover** | Upload failures donâ€™t corrupt timeline; user can retry without duplicate ghost states (or we garbage-collect abandoned states). |
| **Progressive disclosure** | Advanced fields (lane, parent state) optional; happy path is short. |
| **Server is source of truth** | Timeline order and `current` flag come from API after `finish`, not only optimistic UI. |

---

## Part B â€” Actors & objects

**Actors**

| Actor | Role |
|-------|------|
| **User** | Creates projects, commits, restores, compares. |
| **Web client** | Browser UI; file picker; calls APIs. |
| **Sync client** (Phase 2) | Watches folder or explicit push; same APIs as web. |
| **API server** | Auth, validation, DB rows, signed URLs. |
| **Object storage** | Holds file bytes per `storage_path`. |
| **Database** | `projects`, `states`, `state_files`. |

**Core objects**

| Object | Identity | Key relationships |
|--------|----------|-------------------|
| **Project** | `project_id` | Owned by `owner_id`; has many `states`. |
| **State** | `state_id` | Belongs to `project_id`; has â‰¥1 `state_file`; optional `parent_state_id`, `lane`. |
| **State file** | `file_id` | Belongs to `state_id`; `storage_path`, `sha256`, `original_filename`. |

---

## Part C â€” High-level state machines

### C.1 Project (lifecycle)

```text
[no project] --create--> [empty project] --first finish--> [project with memory]
                              |                                    |
                              +---------- more commits ------------+
```

- **Empty:** `state_count === 0`. UX: strong CTA to first commit.  
- **With memory:** timeline non-empty; CTA can be secondary (continue working).

### C.2 Single commit (lifecycle)

```text
[intent] --> start (DB draft row + signed URL) --> upload (PUT storage) --> finish (verify + current)
                    |                                      |
                    +-- abandon / timeout -----------------> [orphan state: policy TBD]
```

**Smoothness rule:** Until `finish` succeeds, timeline should either **hide** this state or show it as **â€œUploadingâ€¦â€** â€” not as a final peer until storage is confirmed.

---

## Part D â€” Workflow W1: Create project

### D.1 Preconditions

- User authenticated.  
- Plan allows another project (e.g. Free: under limit).

### D.2 Steps (user-visible)

1. Navigate to `/projects/new`.  
2. Fill **General** (name, slug, description).  
3. Fill **Configuration** (visibility, template, README, license).  
4. Submit **Create project**.  
5. On success: redirect to `/projects/{id}?created=1` with success copy + copy link.

### D.3 Algorithm: server `CREATE_PROJECT`

```text
INPUT: user U, body B (title, description, visibility, slug, readme, license, template_key)
OUTPUT: project P or error E

1. IF U is null THEN return 401
2. IF count(projects where owner_id = U.id) >= plan_limit(U) THEN return 403 + message
3. IF word_count(B.description) > MAX THEN return 400
4. slug_base â† normalize_slug(B.slug or B.title)
5. LOOP attempt 0..N:
     candidate â† slug_base if attempt=0 else slug_base + "-" + (attempt+1)
     TRY INSERT project (owner_id, title, ..., slug=candidate, ...)
     IF unique violation on (owner_id, slug) THEN CONTINUE loop
     IF other error THEN return 500
     RETURN 201 + P
6. RETURN 409 "could not allocate slug"
```

### D.4 Smoothness (W1)

- Inline validation before submit (name length, word count).  
- On limit: show existing projects + upgrade path, not generic error.  
- After redirect: strip `?created=1` from URL after first paint (already planned).

---

## Part E â€” Workflow W2: First commit (web, Phase 1)

### E.1 Preconditions

- User owns `project_id`.  
- File passes whitelist (extension, size, not temp name).  
- `state_type = commit` â‡’ non-empty `commit_message` (policy: min 1 char or min 3 â€” product choice).

### E.2 User steps (happy path)

1. Open project page.  
2. Click **Create commit** (or **Add first state**).  
3. Modal/stepper:  
   - (Optional) Pick **lane** (model / 2d / presentation / other).  
   - Choose file (drag-drop or picker).  
   - Enter commit message.  
4. **Submit** â†’ client shows progress: â€œPreparingâ€¦â€ â†’ â€œUploadingâ€¦â€ â†’ â€œFinishingâ€¦â€  
5. Success: toast + **scroll/focus new state** in timeline; clear form.

### E.3 Algorithm: `STATE_COMMIT_WEB` (start â†’ upload â†’ finish)

**Phase A â€” Start**

```text
INPUT: U, project_id, state_type, commit_message, file_meta (name, size, mime, sha256), lane?, source=web_manual
OUTPUT: state_id, file_id, upload_url OR error

1. ASSERT U owns project_id
2. IF state_type=commit AND trim(commit_message) empty THEN return 400
3. IF file_size > plan_max_bytes THEN return 413
4. IF extension not in WHITELIST THEN return 400
5. (Optional dedupe) IF state_type=draft AND sha256 = last_state.sha256 THEN return 200 { no_op: true }  // Phase 2
6. INSERT state (project_id, created_by, state_type, commit_message, source, lane, current=false, ...)
7. INSERT state_file (state_id, storage_path, original_filename, sha256, ...)
8. upload_url â† signed_put(storage_path, expiry)
9. RETURN { state_id, file_id, upload_url }
```

**Phase B â€” Upload (client)**

```text
PUT upload_url with file body
IF 4xx/5xx THEN user sees retry; optionally call ABANDON_STATE(state_id) or leave for GC
```

**Phase C â€” Finish**

```text
INPUT: U, state_id, file_id
OUTPUT: ok

1. LOAD state S; ASSERT S.created_by = U and project owned by U
2. VERIFY object exists at storage_path (HEAD or size match) â€” optional but smooth
3. UPDATE all states in project SET current=false WHERE project_id=S.project_id
4. UPDATE S SET current=true
5. UPDATE project SET last_state_at=now(), state_count+=1, storage_bytes+=file_size  // or compute async
6. RETURN { ok: true }
```

### E.4 Ordering (timeline)

```text
ORDER states BY created_at DESC (or ASC for â€œoldest firstâ€ UI â€” pick one globally)
Tie-break: state_id lexicographic
```

**Smoothness:** After `finish`, `GET /states` must return new state first (if sort is newest-first).

### E.5 Failure matrix (W2)

| Failure | User sees | System behavior |
|---------|-----------|-----------------|
| Start OK, upload fails | Retry upload (same URLs if not expired) or â€œStart overâ€ | State may exist incomplete â€” **policy:** auto-delete incomplete states after T hours, or show â€œFailed upload â€” discardâ€ button. |
| Start OK, upload OK, finish fails | â€œAlmost done â€” retry finishâ€ | Idempotent finish: same result if called twice. |
| Network drop mid-upload | Progress bar stuck | Resumable upload (Phase 2+) or restart. |

---

## Workflow W3: Nth commit (web)

Same as W2; optional enhancements:

- **Default lane** = last used lane for this project.  
- **Suggested message** = empty or â€œUpdate modelâ€ template.  
- **Duplicate file warning** (optional): if sha256 matches previous state, â€œSame as v7 â€” commit anyway?â€

---

## Workflow W4: Commit via sync client (Phase 2)

### W4.1 Steps

1. User links **folder** â†” **project_id** (one-time pairing + token).  
2. On file save (or debounce): client computes hash; if changed from last pushed hash â†’ optional **auto-draft** or notify â€œReady to commit.â€  
3. User confirms **Commit** in tray/menu â†’ client runs same **start â†’ PUT â†’ finish** with `source=sync_client`.  
4. Timeline on web updates on next poll or WebSocket (future).

### W4.2 Algorithm: `SYNC_DEBOUNCE` (sketch)

```text
ON file_change(path):
  WAIT debounce 30s
  hash â† sha256(path)
  IF hash == last_local_pushed_hash THEN return
  IF auto_draft_enabled THEN POST state/start draft ... ; upload ; finish
  ELSE notify_user("Changes detected â€” Commit to Esi?")
```

**Smoothness:** Donâ€™t spam commits on every autosave; debounce + explicit commit for milestones.

---

## Workflow W5: Restore & download

### W5.1 Download (any state)

```text
1. User selects state in timeline
2. GET state detail â†’ signed GET URL
3. Browser downloads; filename = original_filename or state_id + ext
```

### W5.2 Restore as current (metadata)

```text
POST restore(state_id):
  SET all states in project current=false
  SET chosen state current=true
  // Does not delete newer states â€” only moves "head" pointer for UI
```

**Clarify in UI:** â€œMark as currentâ€ vs â€œRevert project to this fileâ€ (latter might mean **new commit** copying old bytes â€” future).

---

## Workflow W6: Compare two states

```text
INPUT: state_id A, state_id B (same project)
OUTPUT: metadata side-by-side + download links + previews if available

1. VERIFY A.project_id = B.project_id and user owns project
2. LOAD files for A and B
3. RETURN { A_meta, B_meta, preview_urls? }
```

No binary diff in MVP; smooth = fast load + clear labels.

---

## Part F â€” Lane / branch (optional metadata)

### F.1 On commit start

```text
IF lane provided AND lane in ENUM THEN store on state
ELSE IF project.default_lane THEN store default_lane
ELSE lane = null  // appears in â€œGeneralâ€ timeline
```

### F.2 Timeline filter (UI algorithm)

```text
GET states?lane=model â†’ filter WHERE lane=model OR lane IS NULL (policy: hide null or show in â€œAllâ€)
```

**Smoothness:** Default tab = **All**; lane chips filter without losing context.

---

## Part G â€” Activity & heatmap (consistency)

After **finish** on a commit:

- Increment activity for **user** on **that UTC day** (state created).  
- Project creation already counts separately (existing product behavior).

Algorithm:

```text
ON successful finish for commit-type state:
  activity_day[user][date_utc] += 1
```

---

## Part H â€” End-to-end sequence diagram (text)

```text
User          Web           API           Storage        DB
 |             |             |              |            |
 |--create---->|------------>|--insert proj------------->|
 |<------------|<--project id|              |            |
 |             |             |              |            |
 |--commit---->|--start----->|--insert state+file------>|
 |<------------|<-upload URL |              |            |
 |--PUT file---------------->|--store blob------------->|
 |             |--finish---->|--set current, verify---->|
 |<------------|<--ok--------|              |            |
 |--refresh timeline-------->|--list states----------->|
```

---

## Part I â€” Implementation checklist (smooth order)

1. **States table + RLS** + storage bucket (if not done).  
2. **`POST state/start` + finish** with strict ownership.  
3. **Web UI:** one modal, three phases (pick file â†’ message â†’ progress).  
4. **Timeline GET** + project page list.  
5. **Abandoned upload** policy (TTL or manual discard).  
6. **Download** signed URL.  
7. **Restore current** pointer.  
8. Lane field + filter.  
9. Sync client reuses 2â€“4.

---

## Part J â€” Summary

| Workflow | Core algorithm |
|----------|----------------|
| Create project | Validate â†’ slug retry loop â†’ insert â†’ redirect. |
| Commit | start (insert pending) â†’ PUT storage â†’ finish (verify + set current). |
| Timeline | Order by `created_at`; newest first recommended. |
| Sync | Same commit algorithm; debounce before auto actions. |
| Smooth UX | Clear CTAs, progress states, idempotent finish, orphan policy. |

---

*Planning document. Implement against `esi-mvp-technical-spec.md` and adjust API names to match codebase when building.*

