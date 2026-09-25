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
/// vault (DocumentSession), sheet (EchoSheetScope), Seals (SealStore).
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

            return new HeyDoodCoach.WorkContext
            {
                VaultTitle = vault,
                SheetName = sheet,
                LastSeal = last is null || string.IsNullOrWhiteSpace(last.Name) ? null : last.Name.Trim(),
                SealCount = seals.Count,
                RecentMoments = Array.Empty<string>(),
                GeometryNote = geometry,
            };
        }
        catch
        {
            return null;
        }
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
