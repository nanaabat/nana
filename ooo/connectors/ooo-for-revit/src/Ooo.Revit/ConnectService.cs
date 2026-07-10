using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Bind a Revit document to an OOO vault (connect + vault anchor).</summary>
public static class ConnectService
{
    public static bool Connect(Document doc, bool quiet = false)
    {
        var plugin = OooRevitApplication.Instance;
        if (plugin.Client is null)
        {
            if (!quiet) plugin.Notify("OOO client not initialized.");
            return false;
        }

        if (!EsiPlatformClient.IsConfigured && !IsLocalDevBypass())
        {
            if (!quiet)
            {
                plugin.Notify(
                    "OOO beta: Sign in at Esi → Get OOO → Set up this PC (installs plugin + authorizes).");
            }
            return false;
        }

        if (EsiPlatformClient.IsConfigured)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                if (!quiet) plugin.Notify($"OOO: {gate.Message}");
                return false;
            }

            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint,
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint);
                if (!quiet) plugin.Notify($"OOO: using Esi Core endpoint → {gate.OooEndpoint}");
            }

            plugin.Client.SetBearerToken(gate.CoreToken);
        }

        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        var envProject = Environment.GetEnvironmentVariable("OOO_PROJECT_ID");

        string? projectId = null;
        if (!string.IsNullOrWhiteSpace(envProject))
            projectId = envProject;
        else if (!string.IsNullOrWhiteSpace(doc.PathName) && VaultAnchor.TryLoad(doc.PathName, out var anchor))
        {
            projectId = anchor.VaultId;
            if (!quiet) plugin.Notify($"OOO: vault anchor for this file → {projectId}");
        }
        else if (!string.IsNullOrWhiteSpace(session.ProjectId)
                 && VaultAnchor.HostPathsEqual(session.ConnectedDocumentPath, doc.PathName))
        {
            projectId = session.ProjectId;
        }

        if (string.IsNullOrWhiteSpace(projectId))
        {
            var name = string.IsNullOrWhiteSpace(doc.Title) ? "revit-session" : doc.Title;
            try
            {
                var created = plugin.Client.CreateProjectAsync(name).GetAwaiter().GetResult();
                projectId = created.ProjectId;
                if (!quiet) plugin.Notify($"OOO: created project {projectId}");
            }
            catch (Exception ex)
            {
                if (!quiet) plugin.Notify($"OOO create project failed: {ex.Message}");
                return false;
            }
        }

        session.ProjectId = projectId;
        session.Actor = Environment.UserName;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;

        try
        {
            EnsureGenesisAsync(plugin.Client, session, projectId!).GetAwaiter().GetResult();
            BaselineElements(doc, session, plugin.Client, projectId!);
            var history = plugin.Client.GetHistoryAsync(projectId!, session.TimelineId).GetAwaiter().GetResult();
            session.TimelineHead = history.TimelineHead;

            WriteVaultAnchor(doc, plugin.Client, projectId!, session, quiet);
            session.ConnectedDocumentPath = doc.PathName;

            if (!quiet)
            {
                var tracked = session.TrackedUniqueIds.Count();
                plugin.Notify(
                    $"OOO connected: {projectId} — {history.Entries.Length} record(s), head={history.TimelineHead}");
                plugin.Notify($"OOO: tracking {tracked} model element(s). Edits to geometry, type, height, and parameters grow history.");
                if (OooRevitFeature.LandEnabled)
                    plugin.Notify("OOO: pick a history row and click Land here (or run OooLand).");
            }

            HistoryWindowHost.RefreshAll();
            return true;
        }
        catch (Exception ex)
        {
            session.ProjectId = null;
            session.ConnectedDocumentPath = null;
            session.TimelineHead = null;
            if (!quiet) plugin.Notify($"OOO connect failed: {ex.Message}");
            return false;
        }
    }

    public static void TryAutoConnectOnOpen(Document doc)
    {
        if (!OooRevitFeature.AutoConnectOnOpen) return;
        if (string.IsNullOrWhiteSpace(doc.PathName)) return;

        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        if (!string.IsNullOrEmpty(session.ProjectId)) return;
        if (!VaultAnchor.TryLoad(doc.PathName, out _)) return;

        if (Connect(doc, quiet: true))
        {
            OooRevitApplication.Instance.Notify(
                $"OOO: reconnected on open — {session.ProjectId}, head={session.TimelineHead ?? "none"}");
        }
    }

    internal static void BaselineElements(Document doc, DocumentSession session, OooHttpClient client, string projectId)
    {
        foreach (var element in CollectTrackableElements(doc))
        {
            try
            {
                if (!RevitElementUtil.TryGetAnchorMatrix(element, out var matrix)) continue;
                var parameters = RevitParameterCapture.Snapshot(element);
                var nativeRef = RecordBuilder.RevitNativeRef(element.UniqueId);
                var resolved = client.ResolveNodeAsync(projectId, nativeRef).GetAwaiter().GetResult();
                session.SetElement(element.UniqueId, resolved.NodeId, matrix, element.Id.Value, parameters);
            }
            catch
            {
                // Skip reference geometry and other non-standard elements.
            }
        }
    }

    internal static IEnumerable<Element> CollectTrackableElements(Document doc) =>
        new FilteredElementCollector(doc)
            .WhereElementIsNotElementType()
            .Where(RevitElementUtil.IsTrackable);

    private static void WriteVaultAnchor(
        Document doc,
        OooHttpClient client,
        string projectId,
        DocumentSession session,
        bool quiet)
    {
        if (string.IsNullOrWhiteSpace(doc.PathName))
        {
            if (!quiet)
                OooRevitApplication.Instance.Notify(
                    "OOO: save the .rvt to write a per-file vault anchor (.ooo/<filename>.json).");
            return;
        }

        VaultAnchor.TryLoad(doc.PathName, out var existingAnchor);
        var anchor = new VaultAnchor
        {
            VaultId = projectId,
            OooEndpoint = client.BaseAddress.ToString().TrimEnd('/'),
            Protocol = VaultAnchor.DefaultProtocol,
            EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
                ?? VaultAnchor.DefaultEngineProfileId,
            HostPath = doc.PathName,
            LastSyncedRecordId = existingAnchor.LastSyncedRecordId ?? session.SyncedRecordId,
        };

        try
        {
            anchor.Save(doc.PathName);
            if (!quiet)
            {
                var path = VaultAnchor.ConfigPathForDocument(doc.PathName);
                OooRevitApplication.Instance.Notify($"OOO: vault anchor written → {path}");
            }
        }
        catch (Exception ex)
        {
            if (!quiet) OooRevitApplication.Instance.Notify($"OOO: could not write vault anchor: {ex.Message}");
        }
    }

    internal static async Task EnsureGenesisAsync(OooHttpClient client, DocumentSession session, string projectId)
    {
        GetProjectResponse project;
        try
        {
            project = await client.GetProjectAsync(projectId).ConfigureAwait(false);
        }
        catch
        {
            var created = await client.CreateProjectAsync("revit-session", projectId).ConfigureAwait(false);
            projectId = created.ProjectId;
            project = await client.GetProjectAsync(projectId).ConfigureAwait(false);
        }

        var head = project.Timelines.FirstOrDefault()?.Head;
        if (!string.IsNullOrEmpty(head))
        {
            session.TimelineHead = head;
            return;
        }

        var bootstrapId = RecordBuilder.MintRecordId();
        var bootstrap = RecordBuilder.Bootstrap(
            projectId,
            bootstrapId,
            OooRevitFeature.ToolRef,
            session.Actor);
        var resp = await client.SubmitRecordAsync(projectId, bootstrap).ConfigureAwait(false);
        session.TimelineHead = resp.TimelineHead;
    }

    private static bool IsLocalDevBypass()
    {
        var oooApi = Environment.GetEnvironmentVariable("OOO_API") ?? "http://127.0.0.1:8080";
        return oooApi.IndexOf("127.0.0.1", StringComparison.OrdinalIgnoreCase) >= 0
            || oooApi.IndexOf("localhost", StringComparison.OrdinalIgnoreCase) >= 0;
    }
}
