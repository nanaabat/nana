using Autodesk.Revit.UI;

namespace Ooo.Revit;

/// <summary>Backward-compatible entry for opening the docked history panel.</summary>
public static class HistoryWindowHost
{
    public static void Show(UIDocument uiDoc) => HistoryUiHost.Show(uiDoc);

    public static void RefreshAll() => HistoryUiHost.RefreshAll();
}
