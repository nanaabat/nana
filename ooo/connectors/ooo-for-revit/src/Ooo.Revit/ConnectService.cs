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
    /// <param name="quiet">When true, no modal dialogs — status goes to the History panel only.</param>
    public static bool Connect(Document doc, bool quiet = true)
    {
        var plugin = OooRevitApplication.Instance;
        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);

        if (plugin.Client is null)
        {
            Fail(session, quiet, "OOO client not initialized.");
            return false;
        }

        if (!EsiPlatformClient.IsConfigured && !IsLocalDevBypass())
        {
            Fail(session, quiet, "Sign in at Esi → Get OOO → Set up this PC.");
            return false;
        }

        if (EsiPlatformClient.IsConfigured)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                Fail(session, quiet, gate.Message ?? "Connect not allowed.");
                return false;
            }

            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint,
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint);
                plugin.LogInfo($"OOO endpoint → {gate.OooEndpoint}");
            }

            plugin.Client.SetBearerToken(gate.CoreToken);
        }

        var envProject = Environment.GetEnvironmentVariable("OOO_PROJECT_ID");

        string? projectId = null;
        if (!string.IsNullOrWhiteSpace(envProject))
            projectId = envProject;
        else if (!string.IsNullOrWhiteSpace(doc.PathName) && VaultAnchor.TryLoad(doc.PathName, out var anchor))
        {
            projectId = anchor.VaultId;
            plugin.LogInfo($"OOO vault anchor → {projectId}");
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
                plugin.LogInfo($"OOO created project {projectId}");
            }
            catch (Exception ex)
            {
                Fail(session, quiet, $"Create project failed: {ex.Message}");
                return false;
            }
        }

        session.ProjectId = projectId;
        session.Actor = Environment.UserName;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;

        try
        {
            session.StatusHint = $"{OooRevitPluginInfo.StatusPrefix} - connecting…";
            HistoryUiHost.RefreshAll();

            EnsureGenesisAsync(plugin.Client, session, projectId!).GetAwaiter().GetResult();
            var history = plugin.Client.GetHistoryAsync(projectId!, session.TimelineId).GetAwaiter().GetResult();
            session.TimelineHead = history.TimelineHead;

            WriteVaultAnchor(doc, plugin.Client, projectId!, session);
            session.ConnectedDocumentPath = doc.PathName;

            BaselineService.Start(doc, session, projectId!);
            if (!BaselineService.IsRunning(DocumentSession.DocumentKey(doc.PathName, doc.Title)))
            {
                var tracked = session.TrackedUniqueIds.Count();
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - connected, tracking {tracked} element(s), {history.Entries.Length} record(s).";
            }
            else
            {
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - connected ({history.Entries.Length} record(s)). Baselining existing geometry…";
            }

            plugin.LogInfo(session.StatusHint);

            CaptureService.TryFlushDocument(doc);
            HistoryUiHost.RefreshAll();
            return true;
        }
        catch (Exception ex)
        {
            session.ProjectId = null;
            session.ConnectedDocumentPath = null;
            session.TimelineHead = null;
            Fail(session, quiet, $"Connect failed: {ex.Message}");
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

        Connect(doc, quiet: true);
    }

    internal static void BaselineElements(Document doc, DocumentSession session, OooHttpClient client, string projectId)
    {
        foreach (var element in CollectTrackableElements(doc))
        {
            try
            {
                if (!RevitElementUtil.TryGetAnchorMatrix(element, doc, out var matrix)) continue;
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
        DocumentSession session)
    {
        if (string.IsNullOrWhiteSpace(doc.PathName))
        {
            OooRevitApplication.Instance.LogInfo(
                "OOO: unsaved .rvt — save to write per-file vault anchor (.ooo/<filename>.json).");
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
            OooRevitApplication.Instance.LogInfo(
                $"OOO vault anchor → {VaultAnchor.ConfigPathForDocument(doc.PathName)}");
        }
        catch (Exception ex)
        {
            OooRevitApplication.Instance.LogInfo($"OOO vault anchor write failed: {ex.Message}");
        }
    }

    private static void Fail(DocumentSession session, bool quiet, string message)
    {
        session.StatusHint = $"{OooRevitPluginInfo.StatusPrefix} - {message}";
        if (!quiet)
            OooRevitApplication.Instance.NotifyError(message);
        HistoryUiHost.RefreshAll();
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
