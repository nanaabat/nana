using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Push local SealStore + History moments to Esi after Connect.
/// Recovers vaults that Linked but Seal/moment APIs 403'd (pre-1.8.43).
/// </summary>
internal static class EsiLocalChronicleBackfill
{
    private const int MaxHistoryRows = 80;

    public static void PushAfterConnectFireAndForget(
        DocumentSession session,
        IReadOnlyList<HistoryEntry>? historyEntries)
    {
        var vaultId = session.ProjectId;
        if (string.IsNullOrWhiteSpace(vaultId)) return;
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
            return;
        if (!EsiPlatformClient.HasCadAuth) return;

        var title = EsiVaultLinkEnsure.ResolveLinkTitle(session, null);
        var actor = string.IsNullOrWhiteSpace(session.Actor) ? "Owner" : session.Actor;
        var raw = historyEntries?
            .Where(e => e is not null && !string.IsNullOrWhiteSpace(e.RecordId))
            .ToList() ?? new List<HistoryEntry>();
        var entries = raw.Count <= MaxHistoryRows
            ? raw
            : raw.Skip(raw.Count - MaxHistoryRows).ToList();
        var seals = SealStore.ForProject(vaultId!);

        _ = Task.Run(async () =>
        {
            try
            {
                var esiProjectId = await EsiVaultLinkEnsure
                    .EnsureEsiProjectIdAsync(vaultId!, title, session)
                    .ConfigureAwait(false);
                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    OooLog.Debug(
                        "OOO: Chronicle backfill skipped - vault not linked"
                        + (string.IsNullOrWhiteSpace(EsiPlatformClient.LastLinkFailure)
                            ? "."
                            : $" ({EsiPlatformClient.LastLinkFailure})."));
                    return;
                }

                if (entries.Count > 0)
                {
                    var branch = BranchService.ChronicleBranchLabel(vaultId!, session.TimelineId);
                    await EsiPlatformClient
                        .SyncChronicleHistoryAsync(esiProjectId, title, entries, branch)
                        .ConfigureAwait(false);

                    foreach (var entry in entries)
                    {
                        try
                        {
                            if (string.IsNullOrWhiteSpace(entry.SheetKey)
                                && SheetMomentStore.TryGetSheetId(vaultId!, entry.RecordId, out var remembered)
                                && !string.IsNullOrWhiteSpace(remembered))
                            {
                                entry.SheetKey = remembered;
                            }
                            if (string.IsNullOrWhiteSpace(entry.HostTool))
                                entry.HostTool = CadHostTool.Rhino;
                            await EsiPlatformClient.SyncMomentAsync(
                                    vaultId!,
                                    entry.RecordId,
                                    string.IsNullOrWhiteSpace(entry.TimelineId)
                                        ? session.TimelineId
                                        : entry.TimelineId,
                                    entry.Label,
                                    string.IsNullOrWhiteSpace(entry.Actor) ? actor : entry.Actor,
                                    entry.Tool,
                                    branch,
                                    entry.HostTool,
                                    entry.SheetKey)
                                .ConfigureAwait(false);
                        }
                        catch (Exception momentEx)
                        {
                            EsiChronicleOutbox.Enqueue(
                                vaultId!,
                                esiProjectId,
                                title,
                                branch,
                                entry,
                                momentEx.Message);
                        }
                    }
                }

                foreach (var seal in seals)
                {
                    try
                    {
                        await EsiPlatformClient.SyncSealAsync(
                                vaultId!,
                                seal.RecordId,
                                seal.TimelineId,
                                seal.Name,
                                "manual",
                                "named_tip",
                                seal.SheetId,
                                seal.SheetPath,
                                actor,
                                "esi_only",
                                coreMarkerId: null)
                            .ConfigureAwait(false);
                        var sealSheet = !string.IsNullOrWhiteSpace(seal.SheetId)
                            ? seal.SheetId
                            : null;
                        await EsiPlatformClient.SyncMomentAsync(
                                vaultId!,
                                seal.RecordId,
                                seal.TimelineId,
                                $"[seal] {seal.Name}",
                                actor,
                                "OooSeal",
                                BranchService.DisplayLabel(vaultId!, seal.TimelineId),
                                CadHostTool.Rhino,
                                sealSheet)
                            .ConfigureAwait(false);
                    }
                    catch
                    {
                        /* keep going */
                    }
                }

                EsiOutboxFlushService.RequestFlush("local-chronicle-backfill");
                if (seals.Count > 0 || entries.Count > 0)
                {
                    OooLog.Info(
                        $"Doud: pushed {entries.Count} moment(s) + {seals.Count} Seal(s) to Esi Chronicle.");
                }
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO: Chronicle backfill failed ({ex.Message}).");
            }
        });
    }
}
