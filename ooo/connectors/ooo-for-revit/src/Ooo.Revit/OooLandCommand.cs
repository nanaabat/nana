using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace Ooo.Revit;

[Transaction(TransactionMode.Manual)]
[Regeneration(RegenerationOption.Manual)]
public sealed class OooLandCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
    {
        if (!OooRevitFeature.LandEnabled)
        {
            message = "Land is disabled — set OOO_MVP1B=1.";
            return Result.Cancelled;
        }

        var uiDoc = commandData.Application.ActiveUIDocument;
        if (uiDoc?.Document is not { } doc)
        {
            message = "No active document.";
            return Result.Failed;
        }

        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        if (string.IsNullOrEmpty(session.ViewingRecordId) && string.IsNullOrEmpty(session.TimelineHead))
        {
            message = "Not connected or no history — run OooConnect first.";
            return Result.Cancelled;
        }

        var target = session.ViewingRecordId ?? session.TimelineHead!;
        var result = LandService.ApplySpatial(doc, session, target);
        if (!result.Ok)
        {
            message = result.Error ?? "Land failed.";
            return Result.Failed;
        }

        TaskDialog.Show("OOO Land", $"Landed @ {target} — {result.Applied} element(s) updated.");
        return Result.Succeeded;
    }
}
