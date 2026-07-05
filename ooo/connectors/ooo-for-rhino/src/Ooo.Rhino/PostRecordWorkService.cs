using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Heavy post-record work (ground-truth learning, history UI) on idle — viewport uploads immediately.</summary>
internal static class PostRecordWorkService
{
    public static void Schedule(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string recordId)
    {
        if (doc is null || string.IsNullOrWhiteSpace(recordId)) return;

        var serial = doc.RuntimeSerialNumber;
        var projectId = session.ProjectId;

        void OnIdle(object? sender, System.EventArgs e)
        {
            RhinoApp.Idle -= OnIdle;

            var activeDoc = RhinoDoc.FromRuntimeSerialNumber(serial);
            if (activeDoc is null) return;

            var activeSession = DocumentSession.ForDocument(serial);
            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, System.StringComparison.Ordinal))
                return;

            SelfLearnService.CaptureGroundTruth(activeDoc, activeSession, client, recordId);
            HistoryPanelHost.RefreshAll();
        }

        RhinoApp.Idle += OnIdle;
    }
}
