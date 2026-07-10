using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace Ooo.Revit;

[Transaction(TransactionMode.Manual)]
[Regeneration(RegenerationOption.Manual)]
public sealed class OooDisconnectCommand : IExternalCommand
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
        session.ProjectId = null;
        session.ConnectedDocumentPath = null;
        session.TimelineHead = null;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;

        TaskDialog.Show("OOO", "Document disconnected from OOO.");
        HistoryWindowHost.RefreshAll();
        return Result.Succeeded;
    }
}
