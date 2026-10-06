using System;

using System.Collections.Generic;

using System.IO;

using System.Linq;

using Ooo.Client;

using Rhino;

using Rhino.DocObjects;

using Rhino.Geometry;



namespace Ooo.Rhino;



/// <summary>

/// Doud remembers through the OOO memory layer this document already holds:

/// vault (DocumentSession), sheet (EchoSheetScope), Seals (SealStore), moments (local journal).

/// Read-only. Never reaches Core, never stalls a modeling command.

/// </summary>

internal static class HeyDoodMemory

{

    public static HeyDoodCoach.WorkContext? For(RhinoDoc? doc)

    {

        if (doc is null) return null;

        try

        {

            var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);

            var geometry = Describe(doc, session.ActiveCommandName);

            if (string.IsNullOrWhiteSpace(session.ProjectId))

                return new HeyDoodCoach.WorkContext { GeometryNote = geometry };



            var vault = !string.IsNullOrWhiteSpace(session.VaultDisplayTitle)

                && !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle)

                    ? session.VaultDisplayTitle!.Trim()

                    : ConnectService.VaultTitleFromDocument(doc);



            var sheetId = EchoSheetScope.ResolveSheetId(doc, session);

            var sheet = sheetId.StartsWith(EchoSheetScope.UnsavedPrefix, StringComparison.Ordinal)

                ? (string.IsNullOrWhiteSpace(doc.Name) ? "an unsaved sheet" : doc.Name)

                : Path.GetFileName(sheetId);



            var seals = SealStore.ForProject(session.ProjectId!);

            var last = seals.Count > 0 ? seals[seals.Count - 1] : null;

            var timelineId = string.IsNullOrWhiteSpace(session.TimelineId) ? "tl_main" : session.TimelineId;

            var tipId = session.TimelineHead ?? session.WorkingRecordIdOrHead;

            var (momentCount, recentMoments) = RecentMomentsSinceLastSeal(

                session.ProjectId!,

                timelineId,

                tipId,

                last,

                session,

                doc);



            return new HeyDoodCoach.WorkContext

            {

                VaultTitle = vault,

                SheetName = sheet,

                LastSeal = last is null || string.IsNullOrWhiteSpace(last.Name) ? null : last.Name.Trim(),

                SealCount = seals.Count,

                MomentCount = momentCount,

                RecentMoments = recentMoments,

                GeometryNote = geometry,

            };

        }

        catch

        {

            return null;

        }

    }



    /// <summary>

    /// Mirror Illustrator <c>doudWorkContext</c>: moments since last Seal (or full local history when none).

    /// </summary>

    static (int? MomentCount, IReadOnlyList<string> RecentMoments) RecentMomentsSinceLastSeal(

        string projectId,

        string timelineId,

        string? tipRecordId,

        SealStore.Entry? lastSeal,

        DocumentSession session,

        RhinoDoc doc)

    {

        var entries = LocalHistoryEntries(projectId, timelineId);

        if (entries.Count == 0 || string.IsNullOrWhiteSpace(tipRecordId))

            return (null, Array.Empty<string>());



        List<string> sinceIds;

        if (lastSeal is not null && !string.IsNullOrWhiteSpace(lastSeal.RecordId))

        {

            var span = SealSpan.RecordIdsLeadingToTip(

                projectId,

                tipRecordId,

                entries,

                sheetScoped: true,

                session,

                doc);

            sinceIds = span

                .Where(id => !string.Equals(id, lastSeal.RecordId, StringComparison.Ordinal))

                .ToList();

        }

        else

        {

            sinceIds = entries

                .Where(e =>

                {

                    var tl = string.IsNullOrEmpty(e.TimelineId) ? "tl_main" : e.TimelineId;

                    return string.Equals(tl, timelineId, StringComparison.Ordinal);

                })

                .Select(e => e.RecordId)
                .Where(id => !string.IsNullOrWhiteSpace(id))
                .Select(id => id!)
                .ToList();

        }



        if (sinceIds.Count == 0)

            return (0, Array.Empty<string>());



        var byId = entries.ToDictionary(e => e.RecordId, StringComparer.Ordinal);

        var labels = new List<string>();

        foreach (var id in sinceIds)

        {

            if (!byId.TryGetValue(id, out var entry)) continue;

            var label = entry.Label?.Trim();

            if (string.IsNullOrWhiteSpace(label)) continue;

            labels.Add(label);

        }



        var recent = labels.Count > 8 ? labels.Skip(labels.Count - 8).ToList() : labels;

        return (sinceIds.Count, recent);

    }



    static List<HistoryEntry> LocalHistoryEntries(string projectId, string timelineId)

    {

        var byId = new Dictionary<string, HistoryEntry>(StringComparer.Ordinal);

        foreach (var e in SelfLearnService.HistoryFromLocal(projectId, timelineId))

        {

            if (!string.IsNullOrWhiteSpace(e.RecordId))

                byId[e.RecordId] = e;

        }



        foreach (var item in CaptureJournal.PeekOrdered(projectId, 500))

        {

            if (string.IsNullOrWhiteSpace(item.RecordId)) continue;

            if (byId.TryGetValue(item.RecordId, out var existing))

            {

                if (string.IsNullOrWhiteSpace(existing.Label) && !string.IsNullOrWhiteSpace(item.Label))

                    existing.Label = item.Label;

                continue;

            }



            byId[item.RecordId] = new HistoryEntry

            {

                RecordId = item.RecordId,

                TimelineId = string.IsNullOrWhiteSpace(item.TimelineId) ? timelineId : item.TimelineId,

                Timestamp = item.EnqueuedUtc,

                Label = item.Label ?? "queued capture",

                Actor = System.Environment.UserName,

                Tool = "rhino",

            };

        }



        return byId.Values

            .OrderBy(e => e.Timestamp ?? "", StringComparer.Ordinal)

            .ThenBy(e => e.RecordId, StringComparer.Ordinal)

            .ToList();

    }



    /// <summary>
    /// Read-only description of the geometry on the canvas. Called when Doud is asked,
    /// never from EndCommand. Counts, selection, and span only. No mesh bytes.
    /// </summary>
    static string Describe(RhinoDoc doc, string? command)
    {
        int curves = 0, surfaces = 0, meshes = 0, other = 0;
        int closed = 0, open = 0;
        int selected = 0, selCurves = 0, selSurfaces = 0, selMeshes = 0;
        var selectionBox = BoundingBox.Empty;
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted) continue;
            var kind = obj.ObjectType;
            var isCurve = (kind & ObjectType.Curve) != 0;
            var isSurface = (kind & (ObjectType.Surface | ObjectType.Brep | ObjectType.Extrusion)) != 0;
            var isMesh = (kind & ObjectType.Mesh) != 0;
            if (isCurve) curves++;
            else if (isSurface) surfaces++;
            else if (isMesh) meshes++;
            else other++;
            if (isCurve && obj.Geometry is Curve crv)
            {
                if (crv.IsClosed) closed++;
                else open++;
            }
            if (obj.IsSelected(false) == 0) continue;
            selected++;
            if (isCurve) selCurves++;
            else if (isSurface) selSurfaces++;
            else if (isMesh) selMeshes++;
            if (obj.Geometry is not null)
            {
                var box = obj.Geometry.GetBoundingBox(true);
                if (box.IsValid) selectionBox.Union(box);
            }
        }

        var bits = new List<string>();
        if (curves > 0) bits.Add(curves + (curves == 1 ? " curve" : " curves"));
        if (surfaces > 0) bits.Add(surfaces + (surfaces == 1 ? " surface" : " surfaces"));
        if (meshes > 0) bits.Add(meshes + (meshes == 1 ? " mesh" : " meshes"));
        if (other > 0) bits.Add(other + (other == 1 ? " other object" : " other objects"));
        var note = bits.Count == 0
            ? "The canvas is empty."
            : "On the canvas: " + string.Join(", ", bits) + ".";
        if (closed > 0 || open > 0)
            note += " " + closed + " closed, " + open + " open.";
        if (selected > 0)
        {
            var sel = new List<string>();
            if (selCurves > 0) sel.Add(selCurves + (selCurves == 1 ? " curve" : " curves"));
            if (selSurfaces > 0) sel.Add(selSurfaces + (selSurfaces == 1 ? " surface" : " surfaces"));
            if (selMeshes > 0) sel.Add(selMeshes + (selMeshes == 1 ? " mesh" : " meshes"));
            note += " Selected: " + (sel.Count > 0 ? string.Join(", ", sel) : selected + (selected == 1 ? " object" : " objects")) + ".";
        }

        var span = selectionBox.IsValid ? selectionBox : doc.Objects.BoundingBox;
        if (span.IsValid)
        {
            var dx = Math.Abs(span.Max.X - span.Min.X);
            var dy = Math.Abs(span.Max.Y - span.Min.Y);
            var dz = Math.Abs(span.Max.Z - span.Min.Z);
            var units = doc.ModelUnitSystem.ToString().ToLowerInvariant();
            var which = selectionBox.IsValid ? "The selection spans " : "The model spans ";
            note += " " + which + dx.ToString("0.#") + " by " + dy.ToString("0.#") + " by " + dz.ToString("0.#") + " " + units + ".";
        }

        var layer = doc.Layers.CurrentLayer?.Name;
        if (!string.IsNullOrWhiteSpace(layer)) note += " Active layer: " + layer.Trim() + ".";
        var view = doc.Views.ActiveView?.ActiveViewport?.Name;
        if (!string.IsNullOrWhiteSpace(view)) note += " View: " + view.Trim() + ".";
        if (!string.IsNullOrWhiteSpace(command)) note += " Last command: " + command.Trim() + ".";
        if (note.Length > 480) note = note.Substring(0, 480);
        return note;
    }


}


