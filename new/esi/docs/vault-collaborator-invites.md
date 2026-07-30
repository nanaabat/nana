# Vault collaborator invites

## UX

| Invitee | Manager action | Result |
|---------|----------------|--------|
| Has Esi account | Type `@username` (typeahead from `esi_profiles`) | Immediate `project_collaborators` row |
| Email matches existing auth user | Enter email | Immediate add (same as username) |
| No account | Enter email | Pending invite + Resend email → `/vault-invite/{token}` |

Surfaces:

- **Desk**: titlebar invite popover + Vault Settings → Collaborators
- **Web**: vault page (`/projects/[id]`) → People panel (owners and maintainers manage; members can leave)
- **Shared with me**: `/projects` list splits owned vs collaborator vaults (`membership_role`)

Managers: **owner** or **maintainer**. Only the owner can change visibility, delete the vault, or transfer ownership.

## Accept + first clone

Accept upserts `project_collaborators` and returns a **first_clone** package:

- `vault_id` from `ooo_vault_links` (when Echo is bound)
- Web project / Time Machine paths
- Desk / Echo / GOS tips for cold start

Desk and web list **owned + collaborator** vaults via `listAccessibleProjectsForUser` (`GET /api/projects`).
Private shared vaults load via `getProjectForMember` (`GET /api/projects/:id`).

## Schema

Migrations:

- `supabase/migrations/20260726120000_vault_collaborator_invites.sql`
- `supabase/migrations/20260803120000_projects_select_collaborators.sql` (collaborator SELECT on projects / vault links / roster; maintainer invite manage)

Apply on esi-test / production Supabase before relying on email invites and Shared with me private open.

## Seat math (hard rules)

**Vault owner plan** `maxCollaborators` counts **active collaborators + pending invites** (excludes owner). Maintainers inviting still use the owner's plan.

| Plan | Collaborators per vault |
|------|-------------------------|
| Staff | **Unlimited** |
| Pro Beta (`beta`) | **100** |
| Pro+ | 5 |
| Plus | 15 |
| Pro (GOS-only) / Free | 0 |

Staff never hits a seat gate (`isUnlimitedCollaborators`). Source: `lib/constants/plans.ts` + `lib/pricing/individual-plans.ts`.

## APIs

| Method | Path | Who |
|--------|------|-----|
| GET/POST | `/api/projects/:id/collaborators` | Members list; owner/maintainer invite |
| PATCH/DELETE | `/api/projects/:id/collaborators/:userId` | Manage role/remove; self-leave via DELETE |
| DELETE | `/api/projects/:id/collaborators/invites/:inviteId` | Revoke pending |
| POST | `/api/projects/:id/collaborators/invites/:inviteId/resend` | Rotate token + email |
| GET/POST | `/api/vault-invites/:token` | Preview / accept (rate limited) |
