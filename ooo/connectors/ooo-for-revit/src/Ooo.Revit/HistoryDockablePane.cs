using System;
using Autodesk.Revit.UI;

namespace Ooo.Revit;

/// <summary>Revit dockable pane hosting the OOO history panel.</summary>
public sealed class HistoryPaneProvider : IDockablePaneProvider
{
    public void SetupDockablePane(DockablePaneProviderData data)
    {
        var control = new HistoryPanelControl();
        HistoryUiHost.AttachControl(control);
        data.FrameworkElement = control;
        data.InitialState = new DockablePaneState
        {
            DockPosition = DockPosition.Tabbed,
            TabBehind = DockablePanes.BuiltInDockablePanes.ProjectBrowser,
        };
    }
}

/// <summary>Show / refresh the docked OOO history panel.</summary>
public static class HistoryUiHost
{
    public static readonly DockablePaneId PaneId =
        new(new Guid("8F4A2B1C-9D8E-4F5A-B6C7-1E9D0A2B3C4D"));

    private static HistoryPanelControl? _control;
    private static UIApplication? _uiApp;

    public static void Register(UIControlledApplication application) =>
        application.RegisterDockablePane(PaneId, OooRevitPluginInfo.WindowTitle, new HistoryPaneProvider());

    public static void AttachUiApplication(UIApplication uiApp) => _uiApp = uiApp;

    internal static void AttachControl(HistoryPanelControl control) => _control = control;

    public static void Show(UIDocument uiDoc)
    {
        _uiApp ??= uiDoc.Application;
        var pane = uiDoc.Application.GetDockablePane(PaneId);
        pane.Show();
        _control?.Bind(uiDoc);
    }

    public static void OnViewActivated(UIDocument? uiDoc) => _control?.Bind(uiDoc);

    public static void RefreshAll() => _control?.RefreshFromHost();
}
