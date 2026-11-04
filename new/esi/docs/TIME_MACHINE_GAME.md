# Time Machine game

Player accounts for Time Travel are not product accounts. They live in `tm_players` and the related `tm_*` tables from `supabase/migrations/20261104190000_tm_game_players.sql`. Emails stay off the public board. A row is verified only after a one-time token is consumed.

## Checkpoint of the site before this game

Recoverable branch, pushed, not a history rewrite:

- Branch: `checkpoint/site-before-time-machine`
- SHA: `fca364115f59325e989e0a46791c27b7b725e1f8` (`origin/main` at the time of the checkpoint)

`tryesi.com` is unchanged by this work. It moves only through the Promote workflow. The admin-gated host `https://p4x2q8.tryesi.com` already serves the current `main` build and is limited to `ESI_ADMIN_EMAILS`.

This environment did not create a new deployment. A mistaken production alias would touch tryesi.com. To freeze that checkpoint as its own preview, an operator runs:

```bash
git fetch origin
git checkout checkpoint/site-before-time-machine
cd new/esi
npx vercel deploy --yes
```

Do not pass `--prod`. Do not run `npm run promote:tryesi`. Do not alias the deployment to `tryesi.com` or `www.tryesi.com`. If you want a stable internal name, alias only a hostname that is already access-protected and is not the production domain:

```bash
npx vercel alias set <deployment-url> <internal-host>
```

## Shared history

`lib/time-machine-game/creation-history.ts` is one tape. Rewind moves one index earlier. Fast forward moves one index later. The pointer does not wrap or skip.

Homepage `homepage-v1` states: idea, assemble, change, break. The player starts on the break. The correct state is `assemble` (index 1), the object before the change that leads to the break.

Competitive `geometry-v1` states: spark, mark, scaffold, solid, note, revised, slip, fracture. A verified finish must land on solid (3), then revised (5), then fracture (7), then rewind to revised (5). Revised is the final object.

## Benchmark

Scripted perfect run: 7 fast-forwards and 2 rewinds. Client lock is 680ms per move, so the perfect duration is 9 * 680 = 6120ms. Doud's stored benchmark is 8600ms (2480ms of slack). Beating Doud means a server time strictly under 8600ms. The server rejects any gap under 420ms, and it computes time from its own start and move receipts. Client-submitted durations are not accepted.

## Reveal

Derived from that same benchmark and perfect run. No verified result is tier 0.

| Tier | Best verified time |
| --- | --- |
| 1 | any finish slower than 16000ms |
| 2 | at or under 16000ms |
| 3 | at or under 12000ms |
| 4 | strictly faster than Doud, at or under 8599ms |
| 5 | at or under 7360ms |
| 6 | at or under the 6120ms perfect run |

The frame is a crop of the existing `/brand/doud-og.png` lamp. The source file's waitlist line stays outside the crop.

## Email verification

Registration stores the player with `email_verified_at` null and emails a link through the existing Resend sender (`lib/email/resend.ts`). The link hits `GET /api/tm-game/verify`, which marks the email verified only after the hashed token is consumed. Sign-in for a returning player sends a new token. It does not verify an address by itself.

If Resend is not configured, production hosts (`tryesi.com`, `www.tryesi.com`) do not receive a link and do not flip the verified flag. Other hosts, including local and the developer preview, can return a preview path. That path is the same token route. It is not a fake verified flag.
