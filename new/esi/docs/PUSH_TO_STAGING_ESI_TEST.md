# Push web + desktop to **esi-test** (`staging` → **https://m7k9n2.tryesi.com** / esi-test)

> **Developer stage:** **https://m7k9n2.tryesi.com** (opaque — team only) or [esi-test.vercel.app](https://esi-test.vercel.app). See [`docs/RELEASE_STAGES.md`](RELEASE_STAGES.md).
## What you need locally

- Git remote with **`staging`** branch.
- **Vercel** project **`esi-test`** connected to this repo, **Production branch = `staging`**.
- Env vars on **esi-test** (see `docs/esi-environments-test-vs-main.md`), especially  
  `NEXT_PUBLIC_APP_URL=https://esi-test.vercel.app`.

## 1. Web (Next.js) — shows on esi-test after deploy

From the repo root (`new/esi` if that is your app root):

```bash
git checkout staging
git pull origin staging
# commit your web changes if not already committed
git push origin staging
```

Vercel will build and deploy **`esi-test`** to **`https://esi-test.vercel.app`** when the push lands on `staging` (if Git integration is enabled).

If you use **GitHub Actions** `esi-web-deploy-test-and-main.yml`, the same `staging` push triggers that workflow — complete the TODO deploy step or rely on **Vercel Git** alone (don’t double-deploy unless intended).

## 2. Desktop (Windows) — version + CI artifacts

The desktop app version lives in **`new/desktop/package.json`** (e.g. `0.7.1`). Bump it **in the same commit** as any desktop source change (CI may enforce this).

Pushing **`staging`** runs **`.github/workflows/esi-desktop-release-test-and-main.yml`** (if present on the branch): it builds **`npm run release:win:prepare`** and uploads to GitHub Release tag **`desktop-test`**.

Then point **esi-test** server env at that release:

```text
ESI_DESKTOP_RELEASE_BASE_URL=https://github.com/<OWNER>/<REPO>/releases/download/desktop-test/
```

Redeploy **esi-test** on Vercel after changing env vars.

**Local desktop build** (optional, before push):

```bash
cd new/desktop
npm install
npm run release:win:prepare
# dist/ contains installer + latest.yml — upload manually only if not using CI
```

### Preflight checks (recommended before push)

From `new/esi`:

```bash
npm run desktop:preflight:test
```

This validates the live `esi-test` desktop contract quickly:

- `/api/desktop/info`
- x64 updater feed (`latest.yml`) structure (`version` + `path`)
- referenced installer + `.blockmap`
- `/api/desktop/download/windows`
- auth/pairing route behavior (empty-payload/unauth expected statuses)

Optional full check (test + main parity/version guard):

```bash
npm run desktop:preflight
```

Override URLs/timeouts if needed:

```bash
TEST_ESI_WEB_BASE_URL=https://esi-test.vercel.app MAIN_ESI_WEB_BASE_URL=https://esi-main.vercel.app DESKTOP_GATES_TIMEOUT_MS=30000 npm run desktop:preflight
```

## 3. One-liner checklist

1. `git checkout staging && git pull`
2. Commit web + version bumps with a clear message.
3. `git push origin staging`
4. Wait for Vercel deploy → open **`https://esi-test.vercel.app`**
5. Confirm **`/api/desktop/info`** if you configured `ESI_DESKTOP_RELEASE_BASE_URL`

See also: `docs/esi-test-desktop-release.md`, `docs/esi-push-security-checklist.md`.
