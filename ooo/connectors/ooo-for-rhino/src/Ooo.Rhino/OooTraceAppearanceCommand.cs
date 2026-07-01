using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.DocObjects;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Trace why an object looks the way it does — document state, connect baseline, and timeline at the
/// currently previewed record. Use when a color (e.g. sudden green) appears before any Appearance row.
/// </summary>
[Guid("E7A3B2C1-4D5E-6F70-8192-A3B4C5D6E7F8")]
public class OooTraceAppearanceCommand : Command
{
    public override string EnglishName => "OooTraceAppearance";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("Run OooConnect first.");
            return Result.Nothing;
        }

        var atRecord = session.ViewingRecordId ?? session.LandedRecordId ?? session.TimelineHead;
        if (!string.IsNullOrEmpty(atRecord))
            RhinoApp.WriteLine($"OOO trace @ record {atRecord}");

        var traced = 0;
        var go = new GetObject();
        go.SetCommandPrompt("Select object(s) to trace appearance (Enter = all OOO-tracked objects)");
        go.GroupSelect = true;
        go.SubObjectSelect = false;
        go.EnablePreSelect(true, true);
        go.GetMultiple(0, 0);

        if (go.CommandResult() != Result.Success && go.CommandResult() != Result.Nothing)
            return go.CommandResult();

        if (go.ObjectCount > 0)
        {
            for (var i = 0; i < go.ObjectCount; i++)
            {
                var obj = go.Object(i).Object();
                if (obj is null) continue;
                if (!session.TryGetObject(obj.Id, out var state))
                {
                    RhinoApp.WriteLine($"── {obj.Id}: not an OOO-tracked object (skipped)");
                    continue;
                }

                RhinoApp.WriteLine(AppearanceState.TraceReport(doc, session, plugin.Client, obj, state.NodeId, atRecord));
                traced++;
            }
        }
        else
        {
            foreach (var nodeId in session.MappedNodeIds())
            {
                if (!session.TryGetGuidForNode(nodeId, out var guid)) continue;
                if (doc.Objects.FindId(guid) is not { IsDeleted: false } obj) continue;
                RhinoApp.WriteLine(AppearanceState.TraceReport(doc, session, plugin.Client, obj, nodeId, atRecord));
                traced++;
            }
        }

        if (traced == 0)
            RhinoApp.WriteLine("OOO: no objects to trace — select an object or connect while the model has geometry.");
        else
            RhinoApp.WriteLine($"OOO: traced {traced} object(s). Compare 'timeline @ record' with 'document now' to find bleed.");

        return Result.Success;
    }
}
