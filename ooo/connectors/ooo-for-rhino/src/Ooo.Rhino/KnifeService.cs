using System;
using System.Diagnostics;
using System.IO;
using Ooo.Client;
using Rhino;
using Rhino.FileIO;

namespace Ooo.Rhino;

/// <summary>
/// Echo Knife (Phase B): same vault, new Rhino window, geometry at cut, soft link until Zip.
/// </summary>
internal static class KnifeService
{
    internal sealed class KnifeResult
    {
        public bool Ok { get; }
        public string? ChildPath { get; }
        public string? ChildTimelineId { get; }
        public string? Error { get; }

        private KnifeResult(bool ok, string? childPath, string? childTimelineId, string? error)
        {
            Ok = ok;
            ChildPath = childPath;
            ChildTimelineId = childTimelineId;
            Error = error;
        }

        public static KnifeResult Fail(string error) => new(false, null, null, error);
        public static KnifeResult Success(string childPath, string childTimelineId) =>
            new(true, childPath, childTimelineId, null);
    }

    /// <summary>
    /// Cut at tip (or selected record), write child sheet, open new Rhino, keep same vault.
    /// </summary>
    public static KnifeResult KnifeAtTip(
        RhinoDoc parentDoc,
        DocumentSession session,
        OooHttpClient client,
        string cutRecordId,
        string? displayName = null)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return KnifeResult.Fail("Connect first (OooConnect).");
        if (string.IsNullOrWhiteSpace(parentDoc.Path))
            return KnifeResult.Fail("Save the parent sheet (.3dm) before Knife.");
        if (string.IsNullOrWhiteSpace(cutRecordId))
            return KnifeResult.Fail("No cut record (model or select a History row).");

        // HARD LOCK: Knife at tip keeps parent geometry. Only Land when cutting into the past.
        var land = GeometryLock.LandUnlessAlreadyAtTip(
            parentDoc, session, client, cutRecordId, reason: "Knife");
        if (!land.Ok)
            return KnifeResult.Fail($"Could not Land cut: {land.Error}");

        var knifeId = BranchService.NewKnifeId();
        var suggested = BranchNaming.Sanitize(displayName)
                        ?? BranchNaming.SuggestExplore(session.LandedRecordLabel ?? "Now", session.ProjectId, knifeId)
                        ?? "knife";

        var parentPath = parentDoc.Path!;
        var dir = Path.GetDirectoryName(parentPath)!;
        var baseName = Path.GetFileNameWithoutExtension(parentPath);
        var childName = $"{baseName}-knife-{knifeId.Replace("tl_knife_", "")}.3dm";
        var childPath = Path.Combine(dir, childName);
        if (File.Exists(childPath))
        {
            var i = 2;
            while (File.Exists(childPath))
            {
                childName = $"{baseName}-knife-{i}.3dm";
                childPath = Path.Combine(dir, childName);
                i++;
            }
        }

        try
        {
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!parentDoc.Write3dmFile(childPath, opts))
                return KnifeResult.Fail("Could not write child sheet.");
        }
        catch (Exception ex)
        {
            return KnifeResult.Fail($"Could not write child sheet: {ex.Message}");
        }

        BranchRegistry.Register(
            session.ProjectId,
            knifeId,
            session.TimelineId,
            cutRecordId,
            session.LandedRecordLabel ?? "cut",
            suggested,
            creationMode: BranchRegistry.KindKnife,
            parentHeadAtFork: session.TimelineHead,
            kind: BranchRegistry.KindKnife);

        try
        {
            var anchor = new VaultAnchor
            {
                VaultId = session.ProjectId,
                OooEndpoint = client.BaseAddress.ToString().TrimEnd('/'),
                Protocol = VaultAnchor.DefaultProtocol,
                EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
                    ?? VaultAnchor.DefaultEngineProfileId,
                EsiProjectUrl = session.EsiProjectUrl,
                HostPath = childPath,
                LastSyncedRecordId = cutRecordId,
                TimelineId = knifeId,
                KnifeFromHostPath = parentPath,
                KnifeFromRecordId = cutRecordId,
            };
            anchor.Save(childPath);
        }
        catch (Exception ex)
        {
            return KnifeResult.Fail($"Child anchor failed: {ex.Message}");
        }

        if (!TryLaunchRhino(childPath))
            return KnifeResult.Fail("Child sheet saved, but could not launch a new Rhino window. Open it manually.");

        RhinoApp.WriteLine(
            $"OOO Knife: \"{suggested}\" ({knifeId}) · child sheet: {childPath} · same vault {session.ProjectId}. "
            + "Soft link until Zip (Merge ↑). Parent sheet stays on Working tip.");

        EsiPlatformClient.EmitFireAndForget("echo.knife", new System.Collections.Generic.Dictionary<string, object>
        {
            ["child_timeline_id"] = knifeId,
            ["cut_record_id"] = cutRecordId,
        });

        return KnifeResult.Success(childPath, knifeId);
    }

    private static bool TryLaunchRhino(string childPath)
    {
        try
        {
            var dir = RhinoApp.GetExecutableDirectory();
            var exe = Path.Combine(dir.FullName, "Rhino.exe");
            if (!File.Exists(exe))
                exe = Path.Combine(dir.FullName, "Rhino8.exe");
            if (!File.Exists(exe))
                return false;

            Process.Start(new ProcessStartInfo
            {
                FileName = exe,
                Arguments = $"\"{childPath}\"",
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }
}
