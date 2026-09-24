using System;
using System.IO;
using System.Linq;
using Ooo.Client;
using Rhino;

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
            if (string.IsNullOrWhiteSpace(session.ProjectId)) return null;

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
            };
        }
        catch
        {
            return null;
        }
    }
}
