using System;
using System.Linq;
using System.Text;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Trace pad (ADR-017): push / flip / dim / carry-forward.
/// Independent of Echo; Moment sources are richer when Echo is paired.
/// </summary>
public static class TraceService
{
    public const string DefaultSheetId = "primary";

    public static string WorkingSheetId(DocumentSession session) =>
        string.IsNullOrWhiteSpace(session.TraceWorkingSheetId)
            ? DefaultSheetId
            : session.TraceWorkingSheetId!;

    public static bool EnsureEnabled(out string message)
    {
        if (!OooRhinoFeature.TraceEnabled)
        {
            message =
                "Trace is off for this host model. Select a model that includes Trace "
                + "(or set OOO_TRACE=1 / trace-setup.json).";
            return false;
        }
        message = "";
        return true;
    }

    public static string FormatPad(TraceStackDto stack)
    {
        var sb = new StringBuilder();
        sb.AppendLine(
            $"Trace pad · {stack.Pages.Length} page(s) · focus {stack.FocusIndex}");
        for (var i = 0; i < stack.Pages.Length; i++)
        {
            var p = stack.Pages[i];
            var mark = p.IsFocus ? ">" : (p.Dimmed ? "·" : " ");
            var dim = p.Dimmed ? $" dim@{p.DisplayOpacity:0.00}" : "";
            var carried = p.CarriedForward ? " [carried]" : "";
            var kind = p.Source?.Kind ?? "blank";
            sb.AppendLine(
                $"  {mark} [{i}] {p.Label} ({kind}){dim}{carried}  id={p.PageId}");
        }
        sb.Append("  Pages below focus stay dim until Carry forward.");
        return sb.ToString();
    }

    public static TraceStackDto? Load(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        out string? error)
    {
        error = null;
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            error = "Not connected.";
            return null;
        }
        try
        {
            var stack = client
                .GetTraceStackAsync(session.ProjectId!, WorkingSheetId(session))
                .GetAwaiter()
                .GetResult();
            ApplyLocal(session, stack, doc, client);
            return stack;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return null;
        }
    }

    public static TraceStackDto? Push(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        string? label,
        TraceLookingSourceDto? source,
        out string? error)
    {
        error = null;
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            error = "Not connected.";
            return null;
        }
        try
        {
            var stack = client
                .TracePushAsync(
                    session.ProjectId!,
                    WorkingSheetId(session),
                    label,
                    source ?? new TraceLookingSourceDto { Kind = "blank" })
                .GetAwaiter()
                .GetResult();
            ApplyLocal(session, stack, doc, client);
            return stack;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return null;
        }
    }

    public static TraceStackDto? Flip(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        int delta,
        out string? error)
    {
        error = null;
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            error = "Not connected.";
            return null;
        }
        try
        {
            var stack = client
                .TraceFlipAsync(session.ProjectId!, WorkingSheetId(session), delta)
                .GetAwaiter()
                .GetResult();
            ApplyLocal(session, stack, doc, client);
            return stack;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return null;
        }
    }

    /// <summary>
    /// Carry dim page geometry into Working (pool refs + chronicle create), then mark in Core.
    /// </summary>
    public static TraceStackDto? CarryForward(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc doc,
        string? fromPageId,
        out string? error)
    {
        error = null;
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            error = "Not connected.";
            return null;
        }

        var stack = Load(client, session, doc, out error);
        if (stack == null) return null;
        if (stack.Pages.Length == 0)
        {
            error = "Pad is empty. Run OooTracePush first.";
            return null;
        }

        string pageId;
        if (!string.IsNullOrWhiteSpace(fromPageId))
        {
            pageId = fromPageId!.Trim();
        }
        else
        {
            var below = stack.Pages.LastOrDefault(p => p.Dimmed && p.Index == stack.FocusIndex - 1)
                        ?? stack.Pages.LastOrDefault(p => p.Dimmed);
            if (below == null)
            {
                error = "No dim page below focus to carry. Flip down or Push another page.";
                return null;
            }
            pageId = below.PageId;
        }

        try
        {
            var baked = TraceGeometryService.BakeCarryForward(doc, session, client, pageId);

            var next = client
                .TraceCarryForwardAsync(session.ProjectId!, WorkingSheetId(session), pageId)
                .GetAwaiter()
                .GetResult();
            ApplyLocal(session, next, doc, client);

            if (baked == 0)
            {
                RhinoApp.WriteLine(
                    "OOO TraceCarry: marked carried (no new pool objects; geometry already on Working).");
            }

            return next;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return null;
        }
    }

    /// <summary>Seed pad with current tip as dim underlay + blank focus (when Echo tip exists).</summary>
    public static TraceStackDto? EnsureStarterPad(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc doc,
        out string? error)
    {
        var existing = Load(client, session, doc, out error);
        if (existing == null) return null;
        if (existing.Pages.Length > 0) return existing;

        var tip = session.TimelineHead ?? session.LandedRecordId ?? session.ViewingRecordId;
        if (!string.IsNullOrEmpty(tip) && OooRhinoFeature.LandEnabled)
        {
            var underlay = Push(
                client,
                session,
                doc,
                "Underlay",
                new TraceLookingSourceDto
                {
                    Kind = "record",
                    SheetId = WorkingSheetId(session),
                    RecordId = tip,
                },
                out error);
            if (underlay == null) return null;
        }

        return Push(client, session, doc, "Working", new TraceLookingSourceDto { Kind = "blank" }, out error);
    }

    private static void ApplyLocal(
        DocumentSession session,
        TraceStackDto stack,
        RhinoDoc? doc,
        OooHttpClient? client)
    {
        session.TraceActive = true;
        session.TraceFocusIndex = stack.FocusIndex;
        session.TracePageCount = stack.Pages.Length;
        session.TraceWorkingSheetId = string.IsNullOrWhiteSpace(stack.WorkingSheetId)
            ? DefaultSheetId
            : stack.WorkingSheetId;

        if (doc is not null && client is not null)
            TraceGeometryService.RebuildDimGhosts(doc, session, client, stack);

        RhinoApp.WriteLine(FormatPad(stack));
    }
}
