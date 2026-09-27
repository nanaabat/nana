using System;

using System.Collections.Generic;

using System.IO;

using System.Linq;

using Ooo.Client;

using Rhino;

using Rhino.DocObjects;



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



        var recent = labels.Count > 3 ? labels.Skip(labels.Count - 3).ToList() : labels;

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

    /// Read-only counts of what is on the canvas right now. Called when Doud is asked,

    /// never from EndCommand. No mesh bytes.

    /// </summary>

    static string Describe(RhinoDoc doc, string? command)

    {

        int curves = 0, surfaces = 0, meshes = 0, other = 0;

        foreach (var obj in doc.Objects)

        {

            if (obj is null || obj.IsDeleted) continue;

            var kind = obj.ObjectType;

            if ((kind & ObjectType.Curve) != 0) curves++;

            else if ((kind & (ObjectType.Surface | ObjectType.Brep | ObjectType.Extrusion)) != 0) surfaces++;

            else if ((kind & ObjectType.Mesh) != 0) meshes++;

            else other++;

        }

        var bits = new List<string>();

        if (curves > 0) bits.Add(curves + (curves == 1 ? " curve" : " curves"));

        if (surfaces > 0) bits.Add(surfaces + (surfaces == 1 ? " surface" : " surfaces"));

        if (meshes > 0) bits.Add(meshes + (meshes == 1 ? " mesh" : " meshes"));

        if (other > 0) bits.Add(other + (other == 1 ? " other object" : " other objects"));

        var note = bits.Count == 0

            ? "The canvas is empty."

            : "On the canvas: " + string.Join(", ", bits) + ".";

        if (!string.IsNullOrWhiteSpace(command)) note += " Last command: " + command.Trim() + ".";

        return note;

    }

}


