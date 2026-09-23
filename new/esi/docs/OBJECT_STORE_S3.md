# Object store: AWS S3 direct (Supabase Storage retired)

Every file Esi keeps (tip CAD, Seal stills, viewport PNGs, CAS blobs, GOS pieces,
careers resumes, lounge media, finance receipts, program issue attachments) goes
through `lib/storage/object-store.ts`. The web app talks to S3 with the AWS SDK; no
request touches the `supabase/storage-api` containers any more.

## Why

- The storage containers on the AWS box crash looped for two weeks (storage-api
  downgrade vs `storage.migrations`), which stalled tip CAD and Seal stills.
- The IAM user those containers run as (`esi-ii1-media`) has **no** rights on the
  legacy bucket `esi-object-store-test`. Nothing has been written there since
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

Rows with `legacy_version` point at
`esi-object-store-test/{tenant}/{bucket}/{name}/{version}` (`tenant` = `stub` on
esi-test, `stub-main` on prod). Both steps below are done (2026-09-23): the inline
policy `esi-legacy-object-store-s3` is on `esi-ii1-media`, and the deploy workflows
sync `ESI_OBJECT_STORE_LEGACY_S3_PREFIX` to Vercel (`stub` on esi-test, `stub-main`
on esi-main; tryesi picks it up at the next Promote). Kept here for reference:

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

2. `ESI_OBJECT_STORE_LEGACY_S3_PREFIX=stub-main` on esi-main and `stub` on esi-test
   (bucket defaults to `esi-object-store-test`), set by `esi-web-deploy-test.yml` /
   `esi-web-deploy-main.yml` through `scripts/sync-esi-*-vercel-env.mjs`. The store
   then signs and downloads legacy rows from the versioned key; new writes stay in
   the II.I bucket.
3. Verify with the ops workflow: `esi-apply-aws-mnem-migration.yml`, mode
   `storage-s3-layout` (read only, prints head-object results with masked identity).

## Ops

- Apply the index migration on both tiers: workflow `esi-apply-aws-mnem-migration.yml`,
  target `esi-main` (applies esi-test then esi-main) mode `apply`. It reloads the
  PostgREST schema cache afterwards.
- Storage containers: `scripts/aws-storage-api-ops.mjs --inspect` / `--set-image`.
  They can be stopped once tryesi.com has run on S3 direct for a few days:
  `sudo docker stop esi-supabase-storage-1 esi-supabase-storage-main-1`.
- `scripts/cleanup-state-files-storage.mjs` still targets the Storage API and is
  only useful for the legacy bucket.
