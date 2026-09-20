using System;
using System.Runtime.InteropServices;
using System.Text;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Lists OOO history entries in the command line (panel UI in 1A follow-up).</summary>
[Guid("AC3D4E5F-6071-4234-BC5D-9E0F1A2B3C4D")]
[CommandStyle(Style.Hidden)]
public class OooHistoryCommand : Command
{
    public override string EnglishName => "OooHistory";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            OooLog.Line("OOO client not initialized.");
            return Result.Failure;
        }
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var projectId = session.ProjectId;
        if (string.IsNullOrEmpty(projectId))
        {
            OooLog.Line("No project linked. Run OooConnect first.");
            return Result.Nothing;
        }

        try
        {
            var history = plugin.Client.GetHistoryAsync(projectId).GetAwaiter().GetResult();
            var sb = new StringBuilder();
            sb.AppendLine($"OOO History ({history.Entries.Length} records, head={history.TimelineHead}):");
            foreach (var e in history.Entries)
            {
                var label = string.IsNullOrEmpty(e.Label) ? e.RecordId : e.Label;
                sb.AppendLine($"  {e.Timestamp}  {label}  ({e.Actor})");
            }
            OooLog.Line(sb.ToString());
            return Result.Success;
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO history failed: {ex.Message}");
            return Result.Failure;
        }
    }
}
