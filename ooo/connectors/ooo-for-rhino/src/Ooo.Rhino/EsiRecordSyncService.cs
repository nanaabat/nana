using System;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Mirror one OOO record to Esi (chronicle + moment + viewport) with visible diagnostics.</summary>
internal static class EsiRecordSyncService
{
    public static void AfterRecord(
        RhinoDoc doc,
        DocumentSession session,
        string vaultId,
        string recordId,
        string? recordLabel,
        string? commandName)
    {
        if (!EsiPlatformClient.IsConfigured)
        {
            RhinoApp.WriteLine("OOO: Esi sync skipped — Echo not configured (install from Esi → /echo)");
            return;
        }

        if (string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken))
        {
            RhinoApp.WriteLine("OOO: Esi sync skipped — not signed in (run Echo Setup from /echo)");
            return;
        }

        if (string.IsNullOrWhiteSpace(recordId)) return;

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            RhinoApp.WriteLine("OOO: Esi sync skipped — vault not linked (run OooConnect)");
            return;
        }

        session.EsiProjectId = esiProjectId;

        ViewportCaptureService.UploadForRecord(doc, session, recordId, recordLabel);

        var branchLabel = BranchService.DisplayLabel(vaultId, session.TimelineId);
        var actor = string.IsNullOrWhiteSpace(session.Actor) ? "Owner" : session.Actor;
        var command = string.IsNullOrWhiteSpace(commandName) ? "rhino_action" : commandName;
        var label = string.IsNullOrWhiteSpace(recordLabel) ? command : recordLabel;
        var capturedRecordId = recordId;
        var docTitle = ConnectService.VaultTitleFromDocument(doc);
        var timelineId = session.TimelineId;

        _ = Task.Run(async () =>
        {
            try
            {
                await EsiPlatformClient.SyncMomentAsync(
                        vaultId,
                        capturedRecordId,
                        timelineId,
                        label,
                        actor,
                        command,
                        branchLabel)
                    .ConfigureAwait(false);

                var entry = new HistoryEntry
                {
                    RecordId = capturedRecordId,
                    TimelineId = timelineId,
                    Timestamp = DateTime.UtcNow.ToString("o"),
                    Label = label,
                    Actor = actor,
                    Tool = command,
                };
                await EsiPlatformClient.SyncChronicleHistoryAsync(
                        esiProjectId,
                        docTitle,
                        new[] { entry },
                        branchLabel)
                    .ConfigureAwait(false);

                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"OOO: Esi history synced ({capturedRecordId})")));
            }
            catch (Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"OOO: Esi sync failed — {ex.Message}")));
            }
        });
    }
}
