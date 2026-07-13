using System.Linq;
using System.Text;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace Ooo.Revit;

[Transaction(TransactionMode.Manual)]
[Regeneration(RegenerationOption.Manual)]
public sealed class OooHistoryCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
    {
        var doc = commandData.Application.ActiveUIDocument?.Document;
        if (doc is null)
        {
            message = "No active document.";
            return Result.Failed;
        }

        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        var client = OooRevitApplication.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.ProjectId))
        {
            message = "Not connected.";
            return Result.Cancelled;
        }

        var history = client.GetHistoryAsync(session.ProjectId!, session.TimelineId).GetAwaiter().GetResult();
        var sb = new StringBuilder();
        sb.AppendLine($"Project: {session.ProjectId}");
        sb.AppendLine($"Head: {history.TimelineHead}");
        foreach (var entry in history.Entries)
        {
            sb.AppendLine($"- {entry.Timestamp} | {entry.Label ?? entry.RecordId} | {entry.Actor} | {entry.Tool}");
        }

        TaskDialog.Show("OOO History", sb.ToString());
        return Result.Succeeded;
    }
}
