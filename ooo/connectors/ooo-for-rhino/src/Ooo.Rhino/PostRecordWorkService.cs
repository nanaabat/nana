using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Viewport capture, ground-truth learning, and history UI refresh run on the next idle tick
/// so EndCommand returns immediately after the Core record is written.
/// </summary>
internal static class PostRecordWorkService
{
    public static void Schedule(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string recordId,
        string? recordLabel)
    {
        if (doc is null || string.IsNullOrWhiteSpace(recordId)) return;

        var serial = doc.RuntimeSerialNumber;
        var projectId = session.ProjectId;

        void OnIdle(object? sender, System.EventArgs e)
        {
            RhinoApp.Idle -= OnIdle;

            var activeDoc = RhinoDoc.FromRuntimeSerialNumber(serial);
            if (activeDoc is null || activeDoc.IsDisposed) return;

            var activeSession = DocumentSession.ForDocument(serial);
            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, System.StringComparison.Ordinal))
                return;

            ViewportCaptureService.UploadForRecord(activeDoc, activeSession, recordId, recordLabel);
            SelfLearnService.CaptureGroundTruth(activeDoc, activeSession, client, recordId);
            HistoryPanelHost.RefreshAll();
        }

        RhinoApp.Idle += OnIdle;
    }
}
