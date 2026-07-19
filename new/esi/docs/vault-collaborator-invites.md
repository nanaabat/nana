# Vault collaborator invites

## UX

| Invitee | Owner action | Result |
|---------|--------------|--------|
| Has Esi account | Type `@username` (typeahead from `esi_profiles`) | Immediate `project_collaborators` row |
| Email matches existing auth user | Enter email | Immediate add (same as username) |
| No account | Enter email | Pending invite + Resend email → `/vault-invite/{token}` |

## Accept + first clone

Accept upserts `project_collaborators` and returns a **first_clone** package:

- `vault_id` from `ooo_vault_links` (when Echo is bound)
- Web project / Time Machine paths
- Desk / Echo / GOS tips for cold start

Desk lists **owned + collaborator** vaults via `listAccessibleProjectsForUser` (`GET /api/projects`).

## Schema

Migration: `supabase/migrations/20260726120000_vault_collaborator_invites.sql`

Apply on esi-test / production Supabase before relying on email invites (otherwise API returns a configure error).

## Seat math

Owner plan `maxCollaborators` counts **active collaborators + pending invites**.
