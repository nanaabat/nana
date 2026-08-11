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
            RhinoApp.WriteLine(
                $"OOO: folder vault{label} ({BranchService.ShortVaultId(homeFromFolder.VaultId)}) "
                + "is nearby. Save does not switch vaults - run OooConnect to join.");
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
            RhinoApp.WriteLine($"OOO: identity bound to this file ({doc.Name}) → project {session.ProjectId}.");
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
    /// (sheet-only vaults get a local home when the user picks a save location).
    /// </summary>
    private static void EnsureVaultHomeOnSave(
        RhinoDoc doc, DocumentSession session, OooHttpClient client)
    {
        if (string.IsNullOrWhiteSpace(doc.Path) || string.IsNullOrWhiteSpace(session.ProjectId))
            return;
        var dir = Path.GetDirectoryName(doc.Path);
        if (string.IsNullOrEmpty(dir)) return;

        if (VaultHome.TryLoadFolder(dir, out var existing))
        {
            if (string.Equals(existing.VaultId, session.ProjectId, StringComparison.Ordinal))
            {
                if (!string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
                    && !string.Equals(existing.Label, session.VaultDisplayTitle, StringComparison.Ordinal))
                {
                    existing.Label = session.VaultDisplayTitle;
                    try { existing.SaveToFolder(dir); }
                    catch { /* best-effort */ }
                }
                return;
            }

            // Different vault already owns this folder - keep folder binding; sheet uses per-file.
            return;
        }

        try
        {
            var home = new VaultHome
            {
                VaultId = session.ProjectId!,
                OooEndpoint = client.BaseAddress.ToString().TrimEnd('/'),
                EsiProjectUrl = session.EsiProjectUrl
                    ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                Label = session.VaultDisplayTitle,
            };
            home.SaveToFolder(dir);
            RhinoApp.WriteLine($"OOO: vault home created → {Path.Combine(dir, ".ooo", "vault.json")}");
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
        // Sheet filename must never rename the vault. Only explicit display title
        // (Rename / New vault / vault.json label mirrored into VaultDisplayTitle).
        if (string.IsNullOrWhiteSpace(session.VaultDisplayTitle))
            return;
        _ = doc;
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
            RhinoApp.WriteLine($"OOO: save synced to history record {syncRecordId}");
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: save sync warning - {ex.Message}");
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
