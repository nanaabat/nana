# Bundled Windows desktop release

This folder is populated by:

```bash
npm run sync:desktop-release
```

(run from the `esi` app root, after `npm run dist:win` in `../desktop`.)

The Next.js API uses `latest.yml`, the NSIS installer, and its `.blockmap` from here when `DESKTOP_RELEASE_DIR` is not set—so production hosts without the monorepo layout still serve the correct download.
