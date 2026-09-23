using System;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Stop live capture for this document — history and Esi project stay saved.</summary>
public static class DisconnectService
{
    public static Result Disconnect(RhinoDoc doc, bool quiet = false)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            if (!quiet) OooLog.Line("OOO: not connected.");
            return Result.Nothing;
        }

        var projectId = session.ProjectId;
        EsiPlatformClient.EmitDisconnect();
        OfflineGapGuards.ReleaseInstanceLock();

        session.ProjectId = null;
        session.TimelineHead = null;
        session.TimelineId = "tl_main";
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = null;
        session.WorkingRecordId = null;
        session.SyncedRecordId = null;
        session.ConnectedDocumentPath = null;
        session.EchoSheetId = null;
        session.EchoSheetPath = null;
        session.IsNewSheetBind = false;
        session.SheetHistoryExclusiveAfter = null;
        session.HistoryPreviewActive = false;

        if (!quiet)
        {
            OooLog.Line(
                $"OOO disconnected from {projectId}. History is saved — vault anchor on disk unchanged. "
                + "Connect (dc) to resume recording.");
        }

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
