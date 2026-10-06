# Seal UX / use cases (Echo + Desk + web)

Never use em dashes in product copy. This matrix strengthens Seal naming and keyboard UX after Echo 1.5.96.

## Happy paths

| # | Surface | Flow | Pass |
|---|---|---|---|
| S1 | Rhino History | Type Seal name → **Enter** → Seal | Named Seal on tip; name box clears |
| S2 | Rhino History | Blank name → Enter or Seal click | Auto-name (existing / tip label / "Sealed tip") |
| S3 | Rhino History | Escape in name box | Clears draft; does not Seal |
| S4 | Desk sheet dock | Optional note → Enter | Seals; note clears after success |
| S5 | Desk sheet dock | Empty note → Enter | Seals with `Seal {filename}` |
| S6 | Web Echo Seals | Rename / Why → Enter | Saves (same as Save click) |

## Edge cases (must not regress)

| # | Case | Expected |
|---|---|---|
| E1 | Tip already sealed, no new moments | Status explains; keep modeling; do not duplicate Seal |
| E2 | Not connected | "Connect first (OooConnect)" |
| E3 | No tip yet | "Nothing to seal…" |
| E4 | AccessPaused / Core sync down | Local Seal still allowed; Land blocked |
| E5 | ORWD Accept prefills name | Focus in name box; **Enter** seals without mouse |
| E6 | Name > 80 chars | Sanitize truncates; Seal still succeeds |
| E7 | Concurrent Mist Seals | Last tip wins on Esi; do not Land mid-command |
| E8 | IME composing Enter (Desk/web) | Ignored until composition ends |
| E9 | Shift+Enter in Desk composer | Newline only; does not Seal |
| E10 | Dual-laptop after Seal | Wait Chronicle ready → Download + vault bind → OooConnect |
| E11 | Land an older Seal, redo work, Seal again (panel or `ds`) | New Seal on the new tip; never "Tip already sealed as" the latest older Seal |

## Keyboard contract

| Surface | Enter | Escape | Shift+Enter |
|---|---|---|---|
| Rhino `_sealName` | Seal | Clear draft | n/a (single-line) |
| Desk `#composerBody` (sheet docked) | Seal | (menus only) | Newline |
| Web rename / why | Save patch | — | — |

## UX principles

1. One verb: naming + Seal stay on the same row (no modal).
2. Enter always means the primary action when focus is in the name/note field.
3. Blank name is OK (auto-name); hard empty only if sanitize fails.
4. After success, clear the draft so the next Seal is one Enter away.
5. Status line tells the next step (model more / connect / Chronicle ready).

## Related

- Dual-laptop / Fork bind: `dual-laptop-edge-cases.md`
- Lag: tip/viewport never on EndCommand (`guardrails:modeling-lag`)
