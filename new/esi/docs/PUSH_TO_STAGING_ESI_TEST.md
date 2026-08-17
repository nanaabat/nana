# Push web + desktop to **esi-test** (`staging` → **https://m7k9n2.tryesi.com** / esi-test)

> **Developer stage:** **https://m7k9n2.tryesi.com** (opaque team only) or [esi-test.vercel.app](https://esi-test.vercel.app). See [`docs/RELEASE_STAGES.md`](RELEASE_STAGES.md).
## What you need locally

- Git remote with **`staging`** branch.
- **Vercel** project **`esi-test`** on team **esi-57eb**. Production deploys are **CI-only** (`esi-web-deploy-test.yml`); `vercel.json` sets `git.deploymentEnabled: false` so Git pushes do not double-burn Hobby.
- Env vars on **esi-test** (see `docs/esi-environments-test-vs-main.md`), especially  
  `NEXT_PUBLIC_APP_URL=https://m7k9n2.tryesi.com` (or esi-test.vercel.app).

## 1. Web (Next.js) shows on esi-test after deploy

**Preferred:** branch from `staging`, open a **PR into `staging`**, merge after CI. See [`RELEASE_STAGES.md`](RELEASE_STAGES.md).

Emergency / solo cutover only:

```bash
git checkout staging
git pull origin staging
# commit your web changes if not already committed
git push origin staging
```

GitHub Actions **`esi-web-deploy-test.yml`** is the **only** Production deployer for **esi-test** → **m7k9n2** / esi-test.vercel.app when `staging` updates.

## 2. Desktop (Windows) version + CI artifacts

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
# dist/ contains installer + latest.yml upload manually only if not using CI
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

1. Branch from current `origin/staging`
2. Commit web + version bumps with a clear message
3. Open PR → `staging` (or emergency `git push origin staging`)
4. Wait for deploy → open **m7k9n2** / **`https://esi-test.vercel.app`**
5. Confirm **`/api/desktop/info`** if you configured `ESI_DESKTOP_RELEASE_BASE_URL`

See also: `docs/esi-test-desktop-release.md`, `docs/esi-push-security-checklist.md`.
