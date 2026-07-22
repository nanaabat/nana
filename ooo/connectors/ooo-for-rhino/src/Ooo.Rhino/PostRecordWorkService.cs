using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Viewport capture, ground-truth learning, and history UI refresh run when Rhino is idle
/// and not inside a command — so the next modeling command never waits on PNG upload or mesh IO.
/// </summary>
internal static class PostRecordWorkService
{
    /// <summary>Refresh History panel only (queued captures that skipped Esi/viewport work).</summary>
    public static void SchedulePanelRefreshOnly(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null) return;
        var serial = doc.RuntimeSerialNumber;
        var projectId = session.ProjectId;

        void WaitUntilModelingIdle(object? sender, System.EventArgs e)
        {
            var activeSession = DocumentSession.ForDocument(serial);
            if (activeSession.CommandCaptureDepth > 0) return;

            RhinoApp.Idle -= WaitUntilModelingIdle;

            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, System.StringComparison.Ordinal))
                return;

            HistoryPanelHost.RefreshAll();
        }

        RhinoApp.Idle += WaitUntilModelingIdle;
    }

    /// <summary>
    /// After journal-first capture: panel refresh + ground truth on Idle (no viewport until Core has the record).
    /// </summary>
    public static void ScheduleAfterQueuedCapture(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string recordId)
    {
        if (doc is null || string.IsNullOrWhiteSpace(recordId)) return;

        var serial = doc.RuntimeSerialNumber;
        var projectId = session.ProjectId;

        void WaitUntilModelingIdle(object? sender, System.EventArgs e)
        {
            var activeSession = DocumentSession.ForDocument(serial);
            if (activeSession.CommandCaptureDepth > 0) return;

            RhinoApp.Idle -= WaitUntilModelingIdle;

            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, System.StringComparison.Ordinal))
                return;

            HistoryPanelHost.RefreshAll();

            void GroundTruthWhenIdle(object? sender2, System.EventArgs e2)
            {
                var session2 = DocumentSession.ForDocument(serial);
                if (session2.CommandCaptureDepth > 0) return;

                RhinoApp.Idle -= GroundTruthWhenIdle;

                var doc2 = RhinoDoc.FromRuntimeSerialNumber(serial);
                if (doc2 is null) return;

                if (string.IsNullOrEmpty(session2.ProjectId)
                    || !string.Equals(session2.ProjectId, projectId, System.StringComparison.Ordinal))
                    return;

                if (!SelfLearnService.HasRecoverableGeometry(projectId!, recordId))
                    SelfLearnService.CaptureGroundTruth(doc2, session2, client, recordId);
            }

            RhinoApp.Idle += GroundTruthWhenIdle;
        }

        RhinoApp.Idle += WaitUntilModelingIdle;
    }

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

        void WaitUntilModelingIdle(object? sender, System.EventArgs e)
        {
            var activeSession = DocumentSession.ForDocument(serial);
            if (activeSession.CommandCaptureDepth > 0) return;

            RhinoApp.Idle -= WaitUntilModelingIdle;

            var activeDoc = RhinoDoc.FromRuntimeSerialNumber(serial);
            if (activeDoc is null) return;

            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, System.StringComparison.Ordinal))
                return;

            HistoryPanelHost.RefreshAll();
            ViewportCaptureService.UploadForRecord(activeDoc, activeSession, recordId, recordLabel);

            void GroundTruthWhenIdle(object? sender2, System.EventArgs e2)
            {
                var session2 = DocumentSession.ForDocument(serial);
                if (session2.CommandCaptureDepth > 0) return;

                RhinoApp.Idle -= GroundTruthWhenIdle;

                var doc2 = RhinoDoc.FromRuntimeSerialNumber(serial);
                if (doc2 is null) return;

                if (string.IsNullOrEmpty(session2.ProjectId)
                    || !string.Equals(session2.ProjectId, projectId, System.StringComparison.Ordinal))
                    return;

                if (!SelfLearnService.HasRecoverableGeometry(projectId, recordId))
                    SelfLearnService.CaptureGroundTruth(doc2, session2, client, recordId);
            }

            RhinoApp.Idle += GroundTruthWhenIdle;
        }

        RhinoApp.Idle += WaitUntilModelingIdle;
    }
}
