## Summary

<!-- What changed and why. Keep it short. -->

## Release train

- [ ] Branched from current `staging` (or documented hotfix from `main` with sync back)
- [ ] Target is correct: feature work → **`staging`**; release promote → **`main`** from `staging`
- [ ] Will QA on **m7k9n2 / esi-test** before asking for `main`
- [ ] Does **not** assume merge to `main` updates **tryesi.com** (Promote workflow only)
- [ ] Feature ring / travel: mark `on_test` (or `on_beta`) on the correct DB; do not jump to prod `public` without host QA
- [ ] Migrations: listed vs base; applied on the target Supabase project before ship
- [ ] Hotfix on `main`: confirm `esi-sync-staging-from-main` can FF, or open sync PR

## Test plan

- [ ] `esi-pr-checks` green (typecheck / tests / migration names)
- [ ] Smoke the surface you touched on the stage host for this PR's base

Refs: `new/esi/docs/RELEASE_STAGES.md`, `new/esi/.cursor/rules/release-train.mdc`
