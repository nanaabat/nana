# Object store: AWS S3 direct (Supabase Storage retired)

Every file Esi keeps (tip CAD, Seal stills, viewport PNGs, CAS blobs, GOS pieces,
careers resumes, lounge media, finance receipts, program issue attachments) goes
through `lib/storage/object-store.ts`. The web app talks to S3 with the AWS SDK; no
request touches the `supabase/storage-api` containers any more.

## Why

- The storage containers on the AWS box crash looped for two weeks (storage-api
  downgrade vs `storage.migrations`), which stalled tip CAD and Seal stills.
- The IAM user those containers run as (`esi-ii1-media`) had **no** rights on the
  legacy bucket `esi-object-store-test` until 2026-09-23 (inline policy
  `esi-legacy-object-store-s3`). Nothing has been written there since
  2026-08-20. It does have full object rights on `esi-ii1-media-test` /
  `esi-ii1-media-main`, which the web app already uses for II.I media and chronicle
  captures (`s3m:` refs). The object store now uses those buckets.

## Layout

| Thing | Value |
|---|---|
| Bucket | `ESI_OBJECT_STORE_S3_BUCKET`, default `ESI_II1_MEDIA_S3_BUCKET` (`esi-ii1-media-test` on esi-test, `esi-ii1-media-main` on p4x2q8 / tryesi) |
| Key | `{ESI_OBJECT_STORE_S3_PREFIX}/{bucket}/{path}`; prefix default empty, so `state-files/{path}` (same key chronicle captures already used) |
| Index | `public.esi_object_index` (bucket, name, size, content_type, legacy_version). Replaces `storage.objects` for `list()`. Seeded from `storage.objects` by `supabase/migrations/20260923120000_esi_object_index.sql` |
| Credentials | `ESI_OBJECT_STORE_AWS_*`, else `ESI_II1_MEDIA_AWS_*` (already on Vercel) |
| Mode | `ESI_OBJECT_STORE_MODE=s3` when the II.I bucket is configured. `supabase` forces the old Storage API (rollback only) |

Client uploads (Rhino Dood 1.8.48+, Desk, browser) PUT to an S3 presigned URL and
must **not** send `Authorization`. `token` in presign responses is `"s3"`; the
`complete` endpoints HEAD the object (`stat`) and write the index row.

## Legacy objects (pre 2026-08-20)

Rows with `legacy_version` are the 880 objects the Storage API held before the
outage. They were mirrored **flat** into `esi-object-store-test` on 2026-08-21 as
`{bucket}/{name}` (864 `state-files`, 14 `careers-resumes`, 1 `beta-lounge-media`,
1 `admin-finance`). There is no tenant folder and no version suffix: the `stub/` and
`stub-main/` prefixes the Storage API containers were configured with are empty, and
nothing was written there after 2026-08-20. `legacy_version` is only a marker.

Both steps below are done (2026-09-23). Kept here for reference:

1. AWS IAM, user `esi-ii1-media`, inline policy `esi-legacy-object-store-s3`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:ListBucket", "s3:GetBucketLocation"], "Resource": "arn:aws:s3:::esi-object-store-test" },
    { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::esi-object-store-test/*" }
  ]
}
```

2. `ESI_OBJECT_STORE_LEGACY_S3_BUCKET=esi-object-store-test` on both tiers, set by
   `esi-web-deploy-test.yml` / `esi-web-deploy-main.yml` through
   `scripts/sync-esi-*-vercel-env.mjs` (tryesi picks it up at the next Promote).
   Legacy reads stay off until this is set. `ESI_OBJECT_STORE_LEGACY_S3_PREFIX` is an
   optional folder inside that bucket and must stay **unset** for the 2026-08-21
   mirror; the sync scripts remove it. The store then signs and downloads legacy rows
   from `{bucket}/{name}` in the legacy bucket; new writes stay in the II.I bucket.
3. Verify with the ops workflow: `esi-apply-aws-mnem-migration.yml`, mode
   `storage-s3-layout` (read only). Its head-object probes still use the Storage API
   `{tenant}/{bucket}/{name}/{version}` guess and 404; the flat keys are what the
   `s3 ls` sections list. With the IAM policy in place the identity line shows
   `esi-ii1-media` and the `s3 ls` sections return the four bucket folders.

## Ops

- Apply the index migration on both tiers: workflow `esi-apply-aws-mnem-migration.yml`,
  target `esi-main` (applies esi-test then esi-main) mode `apply`. It reloads the
  PostgREST schema cache afterwards.
- Copy the flat mirror into the II.I buckets (skip keys that already exist), then
  drop `legacy_version` so every host reads one bucket per tier:
  workflow `esi-apply-aws-mnem-migration.yml` mode `s3-copy-legacy`.
- Storage containers: `scripts/aws-storage-api-ops.mjs --inspect` / `--set-image` /
  `--retire`. Mode `storage-retire` stops `esi-supabase-storage-1` and
  `esi-supabase-storage-main-1`, sets restart to no, and pins those compose
  services to profile `retired`. GoTrue, PostgREST, and Kong stay. Rollback is
  the compose backup next to the file (`*.bak-retire-*`) plus
  `docker update --restart=unless-stopped` and `docker start`.
- `scripts/cleanup-state-files-storage.mjs` still targets the Storage API and is
  only useful for the leftover legacy bucket.
