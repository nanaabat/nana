using System;
using System.Collections.Generic;
using System.Diagnostics;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Click = Here (Echo stage overlay, 0 s, never Lands). The one moment Working must become that
/// record is when the user starts a geometry command from it. Doing the Land here, at
/// BeginCommand, keeps every click instant and gives "click" a single meaning; the rebuild is the
/// same exact materializer (genesis * matrix) Land always used, so nothing is guessed. Selection
/// is carried across by node id so a pre-selected Move / Copy still has its objects.
/// </summary>
internal static class LazyLandOnEdit
{
    internal const string Rule =
        "Hover and click stay in the Echo stage (never Land). Working is rewritten only by the "
        + "Land button, Return to latest, or the first geometry command started from a clicked "
        + "past moment (lazy Land at BeginCommand, selection preserved by node id). "
        + "View / selection / inspect commands never trigger it.";

    private static readonly string[] SkipPrefixes =
    {
        "Sel", "Zoom", "Pan", "RotateView", "RotateCamera", "SetView", "SetDisplayMode",
        "Undo", "Redo", "Show", "Hide", "Lock", "Unlock", "Isolate", "Unisolate", "Properties",
        "Options", "Layer", "What", "List", "Distance", "Length", "Area", "Volume", "Angle",
        "Save", "Export", "Print", "Help", "Command", "Named", "Perspective", "Top", "Bottom",
        "Front", "Back", "Left", "Right", "4View", "3View", "MaxViewport", "Wireframe", "Shaded",
        "Rendered", "Ghosted", "XRay", "Technical", "Artistic", "Arctic", "Raytraced",
        "ViewCapture", "Snap", "Ortho", "Planar", "Grid", "Osnap", "Lasso", "Invert", "Tilt",
        "Walkabout", "Turntable", "Spin", "CopyToClipboard", "CutToClipboard", "PointsOn",
        "PointsOff", "Ooo", "Dood", "Escape", "Cancel", "Redraw", "Refresh", "Toolbar", "Panel",
        "Notes", "Audit", "Check",
    };

    /// <summary>Pure policy: commands that must never convert a Here overlay into Working.</summary>
    internal static bool IsNonModelingCommand(string? commandName)
    {
        if (string.IsNullOrWhiteSpace(commandName)) return true;
        foreach (var p in SkipPrefixes)
        {
            if (commandName!.StartsWith(p, StringComparison.OrdinalIgnoreCase)) return true;
        }
        return false;
    }

    /// <summary>
    /// Pure policy: should a geometry command starting now Land the viewed record first?
    /// </summary>
    internal static bool ShouldLand(
        DocumentSession session,
        bool echoStageUp,
        string? commandName)
    {
        if (!echoStageUp) return false;
        if (session.CompareActive) return false;
        var viewing = session.ViewingRecordId;
        if (string.IsNullOrEmpty(viewing)) return false;
        if (session.WorkingIs(viewing)) return false;
        if (IsNonModelingCommand(commandName)) return false;
        return true;
    }

    /// <summary>Rhino entry called from CaptureService.OnBeginCommand (before the object snapshot).</summary>
    internal static bool TryApply(RhinoDoc doc, DocumentSession session, string? commandName)
    {
        if (doc is null || string.IsNullOrEmpty(session.ProjectId)) return false;
        if (!ShouldLand(session, SealGeometryCache.IsEchoStageUp(), commandName)) return false;

        var client = OooRhinoPlugin.Instance?.Client;
        if (client is null) return false;

        var viewing = session.ViewingRecordId!;
        var label = session.LandedRecordLabel ?? BranchService.ShortRecordId(viewing);

        // Carry selection across the rebuild by node id (Guids change on Land).
        var selectedNodes = new List<string>();
        foreach (var obj in doc.Objects.GetSelectedObjects(false, false))
        {
            if (obj is null) continue;
            if (session.TryGetObject(obj.Id, out var st) && !string.IsNullOrEmpty(st.NodeId))
                selectedNodes.Add(st.NodeId);
        }

        var sw = Stopwatch.StartNew();
        LandService.LandResult result;
        try
        {
            result = LandService.ApplySpatial(doc, session, client, viewing, force: true, previewOnly: false);
        }
        catch (Exception ex)
        {
            result = LandService.LandResult.Fail(ex.Message);
        }
        sw.Stop();

        if (!result.Ok)
        {
            OooLog.Line(
                $"OOO: could not make \"{label}\" your Working geometry ({result.Error}). "
                + "Land it from History, then edit.");
            EsiPlatformClient.EmitFireAndForget("land.lazy_on_edit", new Dictionary<string, object>
            {
                ["vault_id"] = session.ProjectId ?? "",
                ["record_id"] = viewing,
                ["ok"] = false,
                ["ms"] = sw.ElapsedMilliseconds,
                ["command"] = commandName ?? "",
            });
            return false;
        }

        var reselected = 0;
        foreach (var node in selectedNodes)
        {
            if (!session.TryGetGuidForNode(node, out var guid)) continue;
            var obj = doc.Objects.FindId(guid);
            if (obj is null || obj.IsDeleted) continue;
            if (obj.Select(true) > 0) reselected++;
        }

        // The user's own command follows; its Undo is a real edit, not a Land revert.
        session.ExpectLandUndoRevert = false;
        session.LandedRecordLabel = label;

        OooLog.Line(
            $"OOO: modeling from \"{label}\" - it is now your Working geometry "
            + $"({result.Applied} object(s), {sw.ElapsedMilliseconds}ms"
            + (reselected > 0 ? $", {reselected} reselected" : "") + ").");
        EsiPlatformClient.EmitFireAndForget("land.lazy_on_edit", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["record_id"] = viewing,
            ["ok"] = true,
            ["ms"] = sw.ElapsedMilliseconds,
            ["applied"] = result.Applied,
            ["reselected"] = reselected,
            ["command"] = commandName ?? "",
        });
        return true;
    }

    /// <summary>Pure policy test for OooSelfTest (no Rhino doc).</summary>
    internal static bool SelfTest(out string detail)
    {
        var s = new DocumentSession { TimelineHead = "rec_tip", ViewingRecordId = "rec_past" };
        if (!ShouldLand(s, echoStageUp: true, "Move")) { detail = "Move from a Here overlay must Land"; return false; }
        if (ShouldLand(s, echoStageUp: false, "Move")) { detail = "no stage → nothing to Land"; return false; }
        if (ShouldLand(s, echoStageUp: true, "Zoom")) { detail = "Zoom must not Land"; return false; }
        if (ShouldLand(s, echoStageUp: true, "SelAll")) { detail = "SelAll must not Land"; return false; }
        if (ShouldLand(s, echoStageUp: true, "Undo")) { detail = "Undo must not Land"; return false; }
        if (ShouldLand(s, echoStageUp: true, "OooSeal")) { detail = "Dood commands must not Land"; return false; }
        s.ViewingRecordId = "rec_tip";
        if (ShouldLand(s, echoStageUp: true, "Move")) { detail = "viewing Working itself needs no Land"; return false; }
        s.ViewingRecordId = "rec_past";
        s.CompareActive = true;
        if (ShouldLand(s, echoStageUp: true, "Move")) { detail = "Compare Looking is a peek, never Lands"; return false; }
        detail = Rule;
        return true;
    }
}
