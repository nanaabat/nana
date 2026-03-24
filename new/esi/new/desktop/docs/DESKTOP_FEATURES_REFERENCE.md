# Esi Desktop features reference

This reference explains how desktop features connect to the larger Esi 2D/3D versioning system.

## Bigger-picture flow

1. User authenticates in desktop through browser handoff.
2. Desktop resolves project context (project list or pairing code).
3. User creates commit with lane + files (+ optional lineage metadata).
4. Backend stores state so web and desktop timelines remain consistent.
5. Update/download endpoints keep all users on compatible desktop versions.

## Feature groups and why they exist

## Identity and access
- **Sign in / sign out**
  - What it does: establishes desktop token tied to web account.
  - Why it matters: same identity across web and desktop avoids split timelines.
- **Pair project**
  - What it does: binds desktop session to a project via pairing code.
  - Why it matters: prevents commits from landing in wrong project history.

## Project context and navigation
- **Time Machine project list + refresh**
  - What it does: pulls current projects from web API.
  - Why it matters: keeps commit target aligned with live backend state.
- **Layout / Explorer toggles**
  - What it does: fast access to timeline, lane controls, and command hints.
  - Why it matters: improves workflow speed for repeated 2D/3D iterations.

## Versioning core
- **Commit panel (tabbed drafts)**
  - What it does: captures commit message, lane, files, and push action.
  - Why it matters: this is the desktop write path to project state history.
- **Lane selector**
  - What it does: tags each commit as `model|drawings|presentation|other`.
  - Why it matters: gives immediate 2D/3D-oriented organization.
- **Lineage metadata support**
  - What it does: supports `continues|derived_from|restores|forks_from`.
  - Why it matters: enables branching/restore semantics across design evolution.

## Status and trust
- **Status bar + info strip**
  - What it does: shows lane, draft label, timeline count, and web version availability.
  - Why it matters: users need confidence they are committing to the right context/environment.
- **Connection/version indicators**
  - What it does: surfaces configured/unavailable web backend state.
  - Why it matters: avoids silent failures and ambiguous release behavior.

## Update and release reliability
- **Desktop info/update/download APIs**
  - What it does: exposes update feeds and installer delivery.
  - Why it matters: stable rollout keeps all collaborators on compatible behavior.
- **Channel-specific web base URL (test/main)**
  - What it does: installer points to environment-appropriate backend host.
  - Why it matters: prevents test/main cross-talk and localhost leakage in production.

## Current capability summary

- **Works now (core MVP)**: sign-in, project refresh, pairing, commit submit, lane tagging, timeline sync path, update contract.
- **Works with limits**: compare from desktop (web fallback), 2D shortcuts (guidance-first), terminal panel (preview), collaboration buttons (gated).
- **Not working yet**: native 3D checkpoint toolchain, desktop lane-history scrub/filter with full compare UX.

## Practical MVP rule

For current release quality, prioritize:
1. reliable auth + project selection;
2. reliable commit upload with lane metadata;
3. truthful status/guardrails for partial features;
4. passing test/main release checks.
