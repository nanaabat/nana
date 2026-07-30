using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Register existing model elements in the background so Connect returns quickly.</summary>
internal static class BaselineService
{
    private const int BatchSize = 30;

    private sealed class BaselineJob
    {
        public string DocKey { get; init; } = "";
        public string ProjectId { get; init; } = "";
        public Queue<string> Remaining { get; } = new();
        public int Total { get; set; }
        public int Done { get; set; }
    }

    private static readonly Dictionary<string, BaselineJob> Jobs = new(StringComparer.OrdinalIgnoreCase);

    public static void Start(Document doc, DocumentSession session, string projectId)
    {
        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var job = new BaselineJob { DocKey = docKey, ProjectId = projectId };

        foreach (var element in ConnectService.CollectTrackableElements(doc))
        {
            if (session.TryGetElement(element.UniqueId, out _)) continue;
            job.Remaining.Enqueue(element.UniqueId);
        }

        job.Total = job.Remaining.Count;
        if (job.Total == 0)
        {
            Jobs.Remove(docKey);
            return;
        }

        Jobs[docKey] = job;
        session.StatusHint =
            $"{OooRevitPluginInfo.StatusPrefix} - baselining {job.Total} element(s) in background…";
    }

    public static bool IsRunning(string docKey) =>
        Jobs.TryGetValue(docKey, out var job) && job.Remaining.Count > 0;

    public static void ProcessNextBatch(UIApplication uiApp)
    {
        if (Jobs.Count == 0) return;

        var client = OooRevitApplication.Instance.Client;
        if (client is null) return;

        foreach (var docKey in Jobs.Keys.ToList())
        {
            if (!Jobs.TryGetValue(docKey, out var job) || job.Remaining.Count == 0) continue;

            var doc = RevitDocumentUtil.FindOpenDocument(uiApp, docKey);
            if (doc is null) continue;

            var session = DocumentSession.ForDocument(docKey);
            var processed = 0;

            while (processed < BatchSize && job.Remaining.Count > 0)
            {
                var uid = job.Remaining.Dequeue();
                if (BaselineOne(doc, session, client, job.ProjectId, uid))
                    job.Done++;
                processed++;
            }

            if (job.Remaining.Count == 0)
            {
                Jobs.Remove(docKey);
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - connected, tracking {session.TrackedUniqueIds.Count()} element(s).";
                HistoryUiHost.RefreshAll();
            }
            else if (processed > 0)
            {
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - baselining {job.Done}/{job.Total} element(s)…";
            }
        }
    }

    private static bool BaselineOne(
        Document doc,
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        string uid)
    {
        var element = doc.GetElement(uid);
        if (element is null || !RevitElementUtil.IsTrackable(element)) return false;

        try
        {
            RevitElementUtil.TryGetAnchorMatrix(element, doc, out var matrix);
            var nativeRef = RecordBuilder.RevitNativeRef(uid);
            var resolved = client.ResolveNodeAsync(projectId, nativeRef).GetAwaiter().GetResult();
            session.SetElement(uid, resolved.NodeId, matrix, element.Id.Value);
            return true;
        }
        catch (Exception ex)
        {
            OooRevitApplication.Instance.LogInfo($"OOO baseline skip [{uid}]: {ex.Message}");
            return false;
        }
    }
}
