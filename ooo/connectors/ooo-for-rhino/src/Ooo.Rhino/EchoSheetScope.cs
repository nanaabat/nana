using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Vault → many sheets (ADR-016 / Law 5). History Seals and Moments are scoped to the
/// active sheet identity, not the whole vault timeline.
/// </summary>
internal static class EchoSheetScope
{
    internal const string UnsavedPrefix = "unsaved:";

    /// <summary>
    /// Stable sheet key for this document: saved filename, else <c>unsaved:{docUid|serial}</c>.
    /// </summary>
    internal static string ResolveSheetId(RhinoDoc? doc, DocumentSession session)
    {
        if (!string.IsNullOrWhiteSpace(session.EchoSheetId))
            return session.EchoSheetId!;

        var path = FirstPath(doc?.Path, session.ConnectedDocumentPath, session.EchoSheetPath);
        if (!string.IsNullOrWhiteSpace(path))
            return Path.GetFileName(path!);

        if (doc is not null)
        {
            var uid = OooDocumentIdentity.EnsureDocUid(doc);
            if (!string.IsNullOrWhiteSpace(uid))
                return UnsavedPrefix + uid;
            return UnsavedPrefix + doc.RuntimeSerialNumber;
        }

        return UnsavedPrefix + "unknown";
    }

    internal static string? ResolveSheetPath(RhinoDoc? doc, DocumentSession session) =>
        FirstPath(doc?.Path, session.ConnectedDocumentPath, session.EchoSheetPath);

    /// <summary>
    /// Bind / refresh sheet identity on the session. NewSheet uses an unsaved key that
    /// never matches former file seals until the user saves this canvas.
    /// </summary>
    internal static void ApplyToSession(
        DocumentSession session,
        RhinoDoc doc,
        bool bindAsNewSheet,
        string? vaultTimelineHeadAtBind)
    {
        if (bindAsNewSheet)
        {
    // Brand-new sheet under the vault: never inherit another .3dm's Seal list.
            // Stays on main (ConnectService forces tl_main); sheet ≠ branch.
            var uid = OooDocumentIdentity.EnsureDocUid(doc);
            session.EchoSheetId = string.IsNullOrWhiteSpace(doc.Path)
                ? UnsavedPrefix + uid
                : Path.GetFileName(doc.Path);
            session.EchoSheetPath = string.IsNullOrWhiteSpace(doc.Path) ? null : doc.Path;
            session.IsNewSheetBind = true;
            session.SheetHistoryExclusiveAfter = string.IsNullOrWhiteSpace(vaultTimelineHeadAtBind)
                ? null
                : vaultTimelineHeadAtBind;
            return;
        }

        var path = FirstPath(doc.Path, session.ConnectedDocumentPath);
        if (!string.IsNullOrWhiteSpace(path))
        {
            session.EchoSheetId = Path.GetFileName(path!);
            session.EchoSheetPath = path;
            session.IsNewSheetBind = false;
            // Existing sheet: show that sheet's history (no exclusive lower bound).
            session.SheetHistoryExclusiveAfter = null;
            return;
        }

        // Untitled reconnect without NewSheet flag: still isolate from other sheets.
        var fallbackUid = OooDocumentIdentity.EnsureDocUid(doc);
        session.EchoSheetId = UnsavedPrefix + fallbackUid;
        session.EchoSheetPath = null;
        session.IsNewSheetBind = true;
        session.SheetHistoryExclusiveAfter = string.IsNullOrWhiteSpace(vaultTimelineHeadAtBind)
            ? null
            : vaultTimelineHeadAtBind;
    }

    /// <summary>After first Save of a NewSheet canvas, promote unsaved:* to the filename.</summary>
    internal static void PromoteOnSave(DocumentSession session, string savedPath)
    {
        if (string.IsNullOrWhiteSpace(savedPath)) return;
        var fileName = Path.GetFileName(savedPath);
        if (string.IsNullOrWhiteSpace(fileName)) return;

        var prior = session.EchoSheetId;
        session.EchoSheetId = fileName;
        session.EchoSheetPath = savedPath;
        // Keep IsNewSheetBind so exclusive-after still hides former vault moments;
        // only the display key changes for new Seals / captures.
        if (!string.IsNullOrWhiteSpace(prior)
            && prior!.StartsWith(UnsavedPrefix, StringComparison.Ordinal)
            && !string.IsNullOrWhiteSpace(session.ProjectId))
        {
            SheetMomentStore.RemapSheetId(session.ProjectId!, prior, fileName);
            SealStore.RemapSheetId(session.ProjectId!, prior, fileName, savedPath);
        }
    }

    internal static bool IsUnsavedSheetId(string? sheetId) =>
        !string.IsNullOrWhiteSpace(sheetId)
        && sheetId!.StartsWith(UnsavedPrefix, StringComparison.Ordinal);

    internal static IReadOnlyList<SealStore.Entry> SealsForActiveSheet(
        DocumentSession session,
        RhinoDoc? doc = null)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId))
            return Array.Empty<SealStore.Entry>();

        var sheetId = ResolveSheetId(doc, session);
        var sheetPath = ResolveSheetPath(doc, session);
        var all = SealStore.ForProject(session.ProjectId!);
        var knownSheetIds = DistinctSheetIds(all);

        return all.Where(e => SealBelongsToSheet(
                e, sheetId, sheetPath, session.IsNewSheetBind, knownSheetIds))
            .ToList();
    }

    internal static bool SealBelongsToSheet(
        SealStore.Entry seal,
        string activeSheetId,
        string? activeSheetPath,
        bool isNewSheetBind,
        IReadOnlyCollection<string> knownSheetIds)
    {
        if (!string.IsNullOrWhiteSpace(seal.SheetId))
        {
            return string.Equals(seal.SheetId, activeSheetId, StringComparison.OrdinalIgnoreCase);
        }

        // Legacy seals without sheet_id: never show on a brand-new NewSheet.
        if (isNewSheetBind || IsUnsavedSheetId(activeSheetId))
            return false;

        if (!string.IsNullOrWhiteSpace(seal.SheetPath)
            && !string.IsNullOrWhiteSpace(activeSheetPath)
            && VaultAnchor.HostPathsEqual(seal.SheetPath, activeSheetPath))
            return true;

        // Legacy unscoped seals: only when this vault has no sheet tags yet, OR the sole
        // tagged sheet IS the active one. Never when COM is the only tagged sheet and CAM is open
        // (that leaked BAR/LAD/IN/WIN onto the wrong sheet after Save).
        if (knownSheetIds.Count == 0)
            return true;
        if (knownSheetIds.Count == 1)
        {
            foreach (var id in knownSheetIds)
            {
                if (string.Equals(id, activeSheetId, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
        }
        return false;
    }

    internal static bool MomentBelongsToActiveSheet(
        DocumentSession session,
        HistoryEntry entry,
        IReadOnlyList<HistoryEntry> allEntries,
        RhinoDoc? doc = null)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId) || string.IsNullOrWhiteSpace(entry.RecordId))
            return false;

        var sheetId = ResolveSheetId(doc, session);
        if (SheetMomentStore.TryGetSheetId(session.ProjectId!, entry.RecordId, out var tagged)
            && !string.IsNullOrWhiteSpace(tagged))
        {
            return string.Equals(tagged, sheetId, StringComparison.OrdinalIgnoreCase);
        }

        // NewSheet: only moments captured after bind (or tagged above).
        if (session.IsNewSheetBind || IsUnsavedSheetId(sheetId))
            return IsAfterExclusiveBound(entry.RecordId, session.SheetHistoryExclusiveAfter, allEntries);

        // ExistingSheet + untagged: seal-span of this sheet's seals, or sole-sheet legacy
        // only when the sole tagged sheet is this active sheet (never another file's tags).
        var sheetSeals = SealsForActiveSheet(session, doc);
        var knownSheetIds = DistinctSheetIds(SealStore.ForProject(session.ProjectId!));
        var soleIsActive = knownSheetIds.Count == 1
            && knownSheetIds.Any(id => string.Equals(id, sheetId, StringComparison.OrdinalIgnoreCase));
        if ((knownSheetIds.Count == 0 || soleIsActive)
            && sheetSeals.Count == SealStore.ForProject(session.ProjectId!).Count)
            return true;

        if (sheetSeals.Count == 0)
        {
            // Existing file with no seals yet for this sheet: show nothing from other sheets.
            return false;
        }

        var tipIds = new HashSet<string>(
            sheetSeals.Select(s => s.RecordId),
            StringComparer.Ordinal);
        if (tipIds.Contains(entry.RecordId))
            return true;

        foreach (var seal in sheetSeals)
        {
            var span = SealSpan.RecordIdsLeadingToTip(
                session.ProjectId!, seal.RecordId, allEntries, sheetScoped: true, session, doc);
            if (SealSpan.IsInSpan(span, entry.RecordId))
                return true;
        }

        // Working moments after this sheet's latest seal, until another sheet's seal tip.
        var chron = allEntries
            .OrderBy(e => e.Timestamp ?? "", StringComparer.Ordinal)
            .ThenBy(e => e.RecordId, StringComparer.Ordinal)
            .ToList();
        var lastSheetSealIdx = -1;
        for (var i = 0; i < chron.Count; i++)
        {
            if (tipIds.Contains(chron[i].RecordId))
                lastSheetSealIdx = i;
        }

        var entryIdx = chron.FindIndex(e =>
            string.Equals(e.RecordId, entry.RecordId, StringComparison.Ordinal));
        if (entryIdx < 0) return false;
        if (entryIdx <= lastSheetSealIdx) return false;

        var otherTips = new HashSet<string>(
            SealStore.ForProject(session.ProjectId!)
                .Where(s => !tipIds.Contains(s.RecordId))
                .Select(s => s.RecordId),
            StringComparer.Ordinal);
        for (var i = lastSheetSealIdx + 1; i < entryIdx; i++)
        {
            if (otherTips.Contains(chron[i].RecordId))
                return false;
        }

        return !otherTips.Contains(entry.RecordId);
    }

    internal static HistoryResponse FilterHistory(
        DocumentSession session,
        HistoryResponse history,
        RhinoDoc? doc = null)
    {
        var entries = history.Entries ?? Array.Empty<HistoryEntry>();
        var filtered = entries
            .Where(e => MomentBelongsToActiveSheet(session, e, entries, doc))
            .ToArray();

        string? head = null;
        if (!string.IsNullOrWhiteSpace(session.TimelineHead)
            && filtered.Any(e => string.Equals(e.RecordId, session.TimelineHead, StringComparison.Ordinal)))
        {
            head = session.TimelineHead;
        }
        else if (filtered.Length > 0)
        {
            head = filtered[filtered.Length - 1].RecordId;
        }
        // NewSheet with no moments yet: leave TimelineHead null so Seals/Moments stay clean.
        // Capture still uses session.TimelineHead (vault predecessor) unchanged.

        return new HistoryResponse
        {
            TimelineHead = head,
            Entries = filtered,
        };
    }

    private static bool IsAfterExclusiveBound(
        string recordId,
        string? exclusiveAfter,
        IReadOnlyList<HistoryEntry> allEntries)
    {
        if (string.IsNullOrWhiteSpace(exclusiveAfter))
            return true;
        if (string.Equals(recordId, exclusiveAfter, StringComparison.Ordinal))
            return false;

        var chron = allEntries
            .OrderBy(e => e.Timestamp ?? "", StringComparer.Ordinal)
            .ThenBy(e => e.RecordId, StringComparer.Ordinal)
            .ToList();
        var boundIdx = chron.FindIndex(e =>
            string.Equals(e.RecordId, exclusiveAfter, StringComparison.Ordinal));
        var recordIdx = chron.FindIndex(e =>
            string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
        if (boundIdx < 0)
            return true;
        if (recordIdx < 0)
            return true;
        return recordIdx > boundIdx;
    }

    private static HashSet<string> DistinctSheetIds(IReadOnlyList<SealStore.Entry> seals)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var s in seals)
        {
            if (!string.IsNullOrWhiteSpace(s.SheetId))
                set.Add(s.SheetId!);
        }
        return set;
    }

    private static string? FirstPath(params string?[] candidates)
    {
        foreach (var c in candidates)
        {
            if (!string.IsNullOrWhiteSpace(c))
                return c;
        }
        return null;
    }
}
