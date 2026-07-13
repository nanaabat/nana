# Staging models rescue catalog

**Created:** 2026-07-13  
**Rescue tip:** `de497a8b`  
**Refs:** `backup/staging-models-rescue` · tag `staging-models-rescue-2026-07-13`

## Phase 0c goal

esi-test matches tryesi.com **website/app/infra shape** from `main`, with **advanced OOO/models** from rescue kept on test + `ooo-esi-test.onrender.com`. tryesi.com / `ooo-esi-main` unchanged.

## KEEP vs DROP (summary)

- **KEEP-1:** Inum product pages / nav / footer  
- **KEEP-3:** ORWD, Mist tokens, Echo sync, Revit/Illustrator/Rhino connectors, plugin zips, ORWD migration  
- **DROP:** finance ports, II.I/morpho dump, stale marketing-only light-mode commits (main already ahead)

See plan `platform_ci_architecture` for full commit lists.
