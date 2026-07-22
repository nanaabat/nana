using System;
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
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        // "Save a Copy As" / export writes a file that is NOT the active document (doc.Path is unchanged).
        // The active doc's identity is untouched, so don't fork or resync against the copy.
        if (!string.IsNullOrWhiteSpace(savedFileName)
            && !VaultAnchor.HostPathsEqual(savedFileName, doc.Path))
        {
            return;
        }

        var boundPath = session.ConnectedDocumentPath;

        // First real save of an Untitled-but-connected document: bind the identity to its new path.
        if (string.IsNullOrWhiteSpace(boundPath))
        {
            session.ConnectedDocumentPath = doc.Path;
            var endpoint = client.BaseAddress.ToString().TrimEnd('/');
            OooDocumentIdentity.Stamp(doc, session.ProjectId!, endpoint, doc.Path);
            RhinoApp.WriteLine($"OOO: identity bound to this file ({doc.Name}) → project {session.ProjectId}.");
            Sync(doc, client, session);
            if (EsiPlatformClient.IsConfigured)
                EsiPlatformClient.SyncVaultTitleFireAndForget(session.ProjectId, ConnectService.VaultTitleFromDocument(doc));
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
        if (EsiPlatformClient.IsConfigured && !string.IsNullOrEmpty(session.ProjectId))
        {
            EsiPlatformClient.SyncVaultTitleFireAndForget(session.ProjectId, ConnectService.VaultTitleFromDocument(doc));
            // Background only: read the .3dm Rhino just wrote. Never re-export (no lag).
            TipCadUploadService.UploadTipCadFireAndForget(
                session,
                doc: null,
                session.SyncedRecordId ?? session.TimelineHead,
                ConnectService.VaultTitleFromDocument(doc),
                preferSavedSheetPath: doc.Path);
        }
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
            RhinoApp.WriteLine($"OOO: save sync warning — {ex.Message}");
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