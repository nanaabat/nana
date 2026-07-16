# GOS CLI Windows binary

`gos-win-x64.exe` is a standalone Node-free Windows build of `packages/gos-cli`.

Rebuild:

```bash
node scripts/build-gos-cli-exe.mjs
```

Served by authenticated `/api/gos/cli/setup?platform=windows` as `gos.exe`.
