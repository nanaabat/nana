using System;
using System.IO;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Keep vault anchor + genesis aligned with the last saved .3dm geometry.</summary>
public static class SaveSyncService
{
    public static void OnDocumentSaved(RhinoDoc doc, OooHttpClient? client, string? savedFileName = null)
    {
        if (client is null) return;
        if (string.IsNullOrWhiteSpace(doc.Path)) return;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);

        // "Save a Copy As" / export writes a file that is NOT the active document (doc.Path is unchanged).
        if (!string.IsNullOrWhiteSpace(savedFileName)
            && !VaultAnchor.HostPathsEqual(savedFileName, doc.Path))
        {
            return;
        }

        // Unconnected sheet under a vault home: never silent-bind on Save.
        // Quiet Connect made CAM.3dm look like vault "CAN" and pulled another sheet's History.
        if (string.IsNullOrEmpty(session.ProjectId)
            && VaultHome.TryLoadNearDocument(doc.Path, out var homeFromFolder))
        {
            var label = string.IsNullOrWhiteSpace(homeFromFolder.Label)
                ? ""
                : $" \"{homeFromFolder.Label.Trim()}\"";
            OooLog.Line(
                $"OOO: folder vault{label} ({BranchService.ShortVaultId(homeFromFolder.VaultId)}) "
                + "is nearby. Save does not switch vaults - Connect (dc) to join.");
            return;
        }

        if (string.IsNullOrEmpty(session.ProjectId)) return;

        var boundPath = session.ConnectedDocumentPath;

        // First real save of an Untitled-but-connected document: bind the identity to its new path.
        if (string.IsNullOrWhiteSpace(boundPath))
        {
            session.ConnectedDocumentPath = doc.Path;
            EchoSheetScope.PromoteOnSave(session, doc.Path);
            var endpoint = client.BaseAddress.ToString().TrimEnd('/');
            OooDocumentIdentity.Stamp(doc, session.ProjectId!, endpoint, doc.Path);
            OooLog.Line($"OOO: identity bound to this file ({doc.Name}) → project {session.ProjectId}.");
            Sync(doc, client, session);
            EnsureVaultHomeOnSave(doc, session, client);
            MaybeSyncVaultTitle(session, doc);
            // Same tip mirror as normal overwrite - first Save must unlock Chronicle Download.
            if (EsiPlatformClient.IsConfigured
                && !OooRhinoPlugin.Instance.LocalDevOverrideActive
                && !string.IsNullOrEmpty(session.ProjectId))
            {
                TipCadUploadService.UploadTipCadFireAndForget(
                    session,
                    doc: null,
                    session.SyncedRecordId ?? session.TimelineHead,
                    ConnectService.VaultTitleFromDocument(doc),
                    preferSavedSheetPath: doc.Path);
            }
            return;
        }

        // Save-As to a different path → fork so the two files' histories stay isolated.
        if (!VaultAnchor.HostPathsEqual(boundPath, doc.Path))
        {
            ConnectService.ForkForSaveAs(doc, client, session, boundPath);
            return;
        }

        // Normal overwrite of the same file.
        Sync(doc, client, session);
        EnsureVaultHomeOnSave(doc, session, client);
        MaybeSyncVaultTitle(session, doc);
        if (EsiPlatformClient.IsConfigured
            && !OooRhinoPlugin.Instance.LocalDevOverrideActive
            && !string.IsNullOrEmpty(session.ProjectId))
        {
            // Background only: read the .3dm Rhino just wrote. Never re-export (no lag).
            TipCadUploadService.UploadTipCadFireAndForget(
                session,
                doc: null,
                session.SyncedRecordId ?? session.TimelineHead,
                ConnectService.VaultTitleFromDocument(doc),
                preferSavedSheetPath: doc.Path);
        }
    }

    /// <summary>
    /// First Save into a folder with no vault.json: that folder becomes the vault home
    /// (Connect may have already written vault.json; this path updates label on Save).
    /// </summary>
    private static void EnsureVaultHomeOnSave(
        RhinoDoc doc, DocumentSession session, OooHttpClient client)
    {
        if (string.IsNullOrWhiteSpace(doc.Path) || string.IsNullOrWhiteSpace(session.ProjectId))
            return;
        var dir = Path.GetDirectoryName(doc.Path);
        if (string.IsNullOrEmpty(dir)) return;

        try
        {
            var endpoint = client.BaseAddress.ToString().TrimEnd('/');
            var result = VaultHome.EnsureForFolder(
                dir,
                session.ProjectId!,
                endpoint,
                session.EsiProjectUrl
                    ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                session.VaultDisplayTitle);
            if (result == VaultHome.EnsureResult.Created)
            {
                OooLog.Line(
                    $"OOO: vault home created → {Path.Combine(dir, LocalVaultLayout.TvDirName, LocalVaultLayout.VaultJsonFileName)}");
            }

            GosBind.EnsureForFolder(dir, session.ProjectId!, oooEndpoint: endpoint);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: vault home write skipped ({ex.Message})");
        }
    }

    private static void MaybeSyncVaultTitle(DocumentSession session, RhinoDoc doc)
    {
        if (!EsiPlatformClient.IsConfigured
            || OooRhinoPlugin.Instance.LocalDevOverrideActive
            || string.IsNullOrEmpty(session.ProjectId))
            return;

        // Learn folder name when Connect left a placeholder "Vault" title.
        ConnectService.TryLearnVaultTitleFromFolder(session, doc, syncEsi: true);

        // Sheet filename must never rename the vault. Only explicit display title
        // (Rename / New vault / vault.json label / learned folder name).
        if (ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle))
            return;
        EsiPlatformClient.SyncVaultTitleFireAndForget(
            session.ProjectId, session.VaultDisplayTitle!);
    }

    private static void Sync(RhinoDoc doc, OooHttpClient client, DocumentSession session)
    {
        var syncRecordId = session.LandedRecordId ?? session.TimelineHead;
        if (string.IsNullOrEmpty(syncRecordId)) return;

        try
        {
            CaptureService.ResyncGenesisToRecord(doc, session, client, syncRecordId);
            session.SyncedRecordId = syncRecordId;
            PersistAnchor(doc, session, client, syncRecordId);
            OooLog.Line($"OOO: save synced to history record {syncRecordId}");
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO: save sync warning - {ex.Message}");
        }
    }

    internal static void PersistAnchor(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string syncRecordId)
    {
        var anchor = VaultAnchor.TryLoad(doc.Path!, out var existing)
            ? existing
            : new VaultAnchor();

        anchor.VaultId = session.ProjectId!;
        anchor.OooEndpoint = client.BaseAddress.ToString().TrimEnd('/');
        anchor.Protocol = VaultAnchor.DefaultProtocol;
        anchor.EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
            ?? VaultAnchor.DefaultEngineProfileId;
        anchor.EsiProjectUrl = session.EsiProjectUrl
            ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId)
            ?? Environment.GetEnvironmentVariable("ESI_PROJECT_URL");
        anchor.HostPath = doc.Path;
        if (!string.IsNullOrWhiteSpace(syncRecordId))
            anchor.LastSyncedRecordId = syncRecordId;
        if (!string.IsNullOrWhiteSpace(session.TimelineId)
            && !TimelineFamily.IsRoot(session.TimelineId))
            anchor.TimelineId = session.TimelineId;
        // Soft link survives save; Zip clears session fields before next persist.
        anchor.KnifeFromHostPath = session.KnifeFromHostPath;
        anchor.KnifeFromRecordId = session.KnifeFromRecordId;
        anchor.Save(doc.Path!);
    }
}
