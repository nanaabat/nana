using System;
using System.IO;
using System.Security.Cryptography;
using Ooo.Client;
using Rhino;
using Rhino.FileIO;

namespace Ooo.Rhino;

/// <summary>
/// Export the open sheet tip as .3dm and upload to Esi so Chronicle Download
/// receives the exact host file (original name).
/// </summary>
internal static class TipCadUploadService
{
    internal static void UploadTipCadFireAndForget(
        DocumentSession session,
        RhinoDoc? doc,
        string? recordId,
        string? label = null)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return;

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId)) return;

        byte[]? tipBytes = null;
        string filename = "tip.3dm";

        try
        {
            if (doc is not null)
            {
                tipBytes = ExportDocBytes(doc);
                filename = TipFilename(doc);
            }
            else
            {
                var path = session.ConnectedDocumentPath;
                if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
                {
                    tipBytes = File.ReadAllBytes(path!);
                    filename = Path.GetFileName(path!) ?? "tip.3dm";
                }
            }
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: tip CAD export skipped ({ex.Message})");
            return;
        }

        if (tipBytes is null || tipBytes.Length == 0) return;

        string hash;
        using (var sha = SHA256.Create())
            hash = BitConverter.ToString(sha.ComputeHash(tipBytes)).Replace("-", "").ToLowerInvariant();

        if (string.Equals(session.LastUploadedTipCadHash, hash, StringComparison.Ordinal))
            return;

        session.LastUploadedTipCadHash = hash;
        var msg = string.IsNullOrWhiteSpace(label)
            ? $"Tip CAD {filename}"
            : $"Tip CAD: {label}";

        EsiPlatformClient.UploadTipCadFireAndForget(
            esiProjectId!,
            tipBytes,
            filename,
            recordId,
            msg);

        RhinoApp.WriteLine($"OOO: uploading tip CAD {filename} for Chronicle Download…");
    }

    private static string TipFilename(RhinoDoc doc)
    {
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            var name = Path.GetFileName(doc.Path);
            if (!string.IsNullOrWhiteSpace(name)) return name!;
        }

        if (!string.IsNullOrWhiteSpace(doc.Name))
        {
            var n = doc.Name.Trim();
            if (n.EndsWith(".3dm", StringComparison.OrdinalIgnoreCase)) return n;
            return n + ".3dm";
        }

        return "tip.3dm";
    }

    private static byte[] ExportDocBytes(RhinoDoc doc)
    {
        var tmp = Path.Combine(Path.GetTempPath(), $"ooo-tip-{Guid.NewGuid():N}.3dm");
        try
        {
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!doc.Write3dmFile(tmp, opts))
                throw new InvalidOperationException("Write3dmFile returned false.");
            return File.ReadAllBytes(tmp);
        }
        finally
        {
            try
            {
                if (File.Exists(tmp)) File.Delete(tmp);
            }
            catch
            {
                /* ignore */
            }
        }
    }
}
