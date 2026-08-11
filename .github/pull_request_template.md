## Summary

<!-- What changed and why. Keep it short. -->

## Feature ownership

<!-- Required for user-visible work. See new/esi/docs/FEATURE_SHIPPING.md -->

- [ ] I own this feature through m7k9n2 → p4x2q8 → ring GA (or this PR is docs/chore only)
- [ ] Feature key (if UI): `________________` · prod default ring: `off` / `staff`
- [ ] Rollback: disable flag / set ring `off` (no redeploy needed)

### Feature brief (non-trivial)

<!-- Delete if chore/docs -->
- **Risk:** low | medium | high
- **Depends on Promote?** no (dark ok) | yes (needs build on tryesi first)

## Release train

- [ ] Branched from current `staging` (or documented hotfix from `main` with sync back)
- [ ] Target is correct: feature work → **`staging`**; release promote → **`main`** from `staging`
- [ ] Will QA on **m7k9n2 / esi-test** before asking for `main`
- [ ] Does **not** assume merge to `main` updates **tryesi.com** (Promote = build; rings = my feature GA)
- [ ] Feature ring / travel: mark `on_test` (or `on_beta`) on the correct DB; do not jump to prod `public` without host QA
- [ ] Migrations: listed vs base; applied on the target Supabase project before ship
- [ ] Hotfix on `main`: confirm `esi-sync-staging-from-main` can FF, or open sync PR

## Test plan

- [ ] `esi-pr-checks` green (typecheck / tests / migration names)
- [ ] Smoke the surface you touched on the stage host for this PR's base

Refs: `new/esi/docs/FEATURE_SHIPPING.md`, `new/esi/docs/RELEASE_STAGES.md`, `new/esi/.cursor/rules/release-train.mdc`
