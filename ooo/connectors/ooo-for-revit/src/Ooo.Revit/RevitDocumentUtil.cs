using System;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace Ooo.Revit;

internal static class RevitDocumentUtil
{
    public static Document? FindOpenDocument(UIApplication uiApp, string docKey)
    {
        foreach (Document doc in uiApp.Application.Documents)
        {
            if (string.Equals(
                    DocumentSession.DocumentKey(doc.PathName, doc.Title),
                    docKey,
                    StringComparison.OrdinalIgnoreCase))
            {
                return doc;
            }
        }

        return null;
    }
}
