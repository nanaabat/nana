# Esi â€” Troubleshooting

## Internal Server Error / nothing works

**Fix applied:**

1. **Middleware disabled** â€” `middleware.ts` was renamed to `middleware.ts.bak` so it no longer runs. Supabase auth in middleware was causing 500s.
2. **Layout simplified** â€” Google fonts removed; using system fonts.

**To run the app:**

1. Stop any other process on port 3000 (or use port 3001).
2. Run `npm run dev` (or `npm run dev:alt` for port 3001).
3. Open `http://localhost:3000` (or `http://localhost:3001`).

**If port 3000 is in use:**

```powershell
# Find what's using port 3000
netstat -ano | findstr :3000

# Kill it (replace PID with the number from the last column)
taskkill /PID <PID> /F
```

Or run `npm run dev:alt` to use port 3001.

---

## Re-enable auth later

When ready to re-enable:

1. Rename `middleware.ts.bak` back to `middleware.ts`.
2. Restore the middleware logic from git history.
3. Uncomment the auth redirect in `app/(app)/layout.tsx`.

