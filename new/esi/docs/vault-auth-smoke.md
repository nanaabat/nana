# Vault authentication promotion checks

Existing authentication reliability repair; no database migration or new feature ring.

## Automated checks

Run `npx vitest run tests/unit/gotrue-oauth-flow.test.ts tests/unit/vault-auth-reliability.test.ts` and the normal `esi-pr-checks` workflow.

## Host and device checks before promotion

Use the staging build first, then the production-backend admin preview. Because Vault routing depends on the hostname, also verify the Vault host behavior with a controlled preview hostname mapping before production promotion. Do not point the public Vault hostname at an unverified build.

On iPhone Safari, Android Chrome, and the installed home-screen app:
- Start from Vault home and from a specific vault deep link. Google and email login must return to that destination.
- Switch between signup and login; the destination must remain intact.
- Complete the callback in a new browser context without the original destination cookie.
- Close and reopen; renew an expired access token without bouncing to workspace.
- Test older host-only cookies alongside shared production cookies, including chunked sessions.
- Reopen after sign-out; private cached screens must not be served.
- Interrupt connectivity and restore it. The session recovery action must return to the same page.
- Exercise Verse, Vaurs, Vous, and Vaults after authentication.
- Regression: II.I stays on its own feed/deep links; main Esi and desktop linking keep their destinations.
- Confirm the live GoTrue redirect allowlist includes the Vault callback origin.

## Release and rollback

PR into staging → staging QA → staging-to-main release PR → admin preview QA → existing Promote workflow. Verify both tryesi.com and vault.tryesi.com serve the intended deployment after promotion. This PR does not perform promotion.

Rollback by reverting the commit and redeploying through the release train. Cookie migration may require affected browsers to sign in again; do not restore the old authenticated-page service-worker cache.
