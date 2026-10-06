using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Mirror one OOO record to Esi (chronicle + moment + viewport) with outbox on failure.</summary>
internal static class EsiRecordSyncService
{
    public static void AfterRecord(
        RhinoDoc doc,
        DocumentSession session,
        string vaultId,
        string recordId,
        string? recordLabel,
        string? commandName,
        string[]? changeClasses = null,
        string[]? channels = null,
        string[]? affectedLayers = null)
    {
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
        {
            OooLog.Debug(OooRhinoPlugin.Instance.LocalDevOverrideActive
                ? "OOO: Esi sync skipped - local Core override active"
                : "OOO: Esi sync skipped - Echo not configured (install from Esi -> /dood)");
            return;
        }

        // Law 8: device lease alone is enough after Dood Setup (do not require GoTrue).
        if (!EsiPlatformClient.HasCadAuth)
        {
            OooLog.Debug("OOO: Esi sync skipped - not signed in (run Doud from /dood)");
            return;
        }

        if (string.IsNullOrWhiteSpace(recordId)) return;

        OooLog.Debug($"OOO: Esi sync starting for {recordId}...");

        var branchLabel = BranchService.ChronicleBranchLabel(vaultId, session.TimelineId);
        var actor = string.IsNullOrWhiteSpace(session.Actor) ? "Owner" : session.Actor;
        var command = string.IsNullOrWhiteSpace(commandName) ? "rhino_action" : commandName;
        var label = string.IsNullOrWhiteSpace(recordLabel) ? command : recordLabel;
        var capturedRecordId = recordId;
        // Vault title — never the .3dm stem. Moments sync without Save or Seal.
        var docTitle = !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle)
            ? session.VaultDisplayTitle!.Trim()
            : (ConnectService.FolderNameForVault(doc.Path)
               ?? ConnectService.VaultTitleFromDocument(doc));
        var timelineId = session.TimelineId;
        var sessionEsiProjectId = session.EsiProjectId;
        var docSerial = doc.RuntimeSerialNumber;
        var capturedClasses = changeClasses;
        var capturedChannels = channels;
        var capturedLayers = affectedLayers;

        string? sheetKey = null;
        try
        {
            sheetKey = EchoSheetScope.ResolveSheetId(doc, session);
        }
        catch
        {
            sheetKey = null;
        }

        var entry = new HistoryEntry
        {
            RecordId = capturedRecordId,
            TimelineId = timelineId,
            Timestamp = DateTime.UtcNow.ToString("o"),
            Label = label,
            Actor = actor,
            Tool = command,
            HostTool = CadHostTool.Rhino,
            SheetKey = sheetKey,
            ChangeClasses = capturedClasses,
            Channels = capturedChannels,
            AffectedLayers = capturedLayers,
        };

        _ = Task.Run(async () =>
        {
            string? esiProjectId = null;
            try
            {
                await EsiPlatformClient.TryRefreshAccessTokenAsync().ConfigureAwait(false);

                esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, sessionEsiProjectId);
                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    esiProjectId = await EsiVaultLinkEnsure
                        .EnsureEsiProjectIdAsync(vaultId, docTitle, session: null)
                        .ConfigureAwait(false);
                }

                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    EsiChronicleOutbox.Enqueue(
                        vaultId, "", docTitle, branchLabel, entry,
                        EsiPlatformClient.LastLinkFailure ?? "vault not linked");
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        OooLog.Info(
                            "OOO: Esi sync queued - vault not linked yet. "
                            + OfflineQueueStatus.StatusLine(vaultId))));
                    return;
                }

                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    var active = DocumentSession.ForDocument(docSerial);
                    active.EsiProjectId = esiProjectId;
                }));

                // Chronicle (ooo_events) is what Studio reads — must succeed even if moments API fails.
                await EsiPlatformClient.SyncChronicleHistoryAsync(
                        esiProjectId,
                        docTitle,
                        new[] { entry },
                        branchLabel)
                    .ConfigureAwait(false);

                await EsiPlatformClient.SyncMomentAsync(
                        vaultId,
                        capturedRecordId,
                        timelineId,
                        label,
                        actor,
                        command,
                        branchLabel,
                        CadHostTool.Rhino,
                        sheetKey)
                    .ConfigureAwait(false);

                EsiChronicleOutbox.Remove(vaultId, capturedRecordId);

                // Tip CAD mirror is Seal/Save only (never after each Extrude / History row).
                OooLog.Debug($"OOO: Esi history synced ({capturedRecordId})");
            }
            catch (HttpRequestException ex)
            {
                EsiChronicleOutbox.Enqueue(
                    vaultId, esiProjectId ?? "", docTitle, branchLabel, entry, ex.Message);
                EsiPlatformClient.EmitFireAndForget("offline.outbox_enqueued", new Dictionary<string, object>
                {
                    ["vault_id"] = vaultId,
                    ["record_id"] = capturedRecordId,
                    ["error"] = ex.Message.Length > 120 ? ex.Message.Substring(0, 120) : ex.Message,
                    ["outbox_depth"] = EsiChronicleOutbox.PendingCount(vaultId),
                });
                // Actionable once: queue depth, not every success path.
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    OooLog.Info(
                        $"OOO: Esi sync queued - {ex.Message}. "
                        + OfflineQueueStatus.StatusLine(vaultId))));
            }
            catch (Exception ex)
            {
                EsiChronicleOutbox.Enqueue(
                    vaultId, esiProjectId ?? "", docTitle, branchLabel, entry, ex.Message);
                EsiPlatformClient.EmitFireAndForget("offline.outbox_enqueued", new Dictionary<string, object>
                {
                    ["vault_id"] = vaultId,
                    ["record_id"] = capturedRecordId,
                    ["error"] = ex.Message.Length > 120 ? ex.Message.Substring(0, 120) : ex.Message,
                    ["outbox_depth"] = EsiChronicleOutbox.PendingCount(vaultId),
                });
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    OooLog.Info(
                        $"OOO: Esi sync queued - {ex.Message}. "
                        + OfflineQueueStatus.StatusLine(vaultId))));
            }
        });
    }
}
