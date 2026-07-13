using System;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>OOO for Revit — Echo MVP 1A/1B entry point.</summary>
public sealed class OooRevitApplication : IExternalApplication
{
    public static OooRevitApplication Instance { get; private set; } = null!;

    public OooHttpClient? Client { get; private set; }

    public Result OnStartup(UIControlledApplication application)
    {
        Instance = this;
        var baseUrl = Environment.GetEnvironmentVariable("OOO_API")
            ?? EsiPlatformClient.ConfiguredCoreEndpoint
            ?? "http://127.0.0.1:8080";

        try
        {
            Client = new OooHttpClient(baseUrl);
            CaptureService.Initialize(application);
            HistoryUiHost.Register(application);
            application.ViewActivated += (_, e) =>
            {
                var uiDoc = new UIDocument(e.Document);
                HistoryUiHost.AttachUiApplication(uiDoc.Application);
                HistoryUiHost.OnViewActivated(uiDoc);

                var docKey = DocumentSession.DocumentKey(e.Document.PathName, e.Document.Title);
                var session = DocumentSession.ForDocument(docKey);
                RevitPreviewVisibility.ReapplyIfPreviewing(e.Document, session);
            };
            application.ControlledApplication.DocumentOpened += (_, e) =>
                ConnectService.TryAutoConnectOnOpen(e.Document);
            application.ControlledApplication.DocumentClosed += (_, _) => { };
            CreateRibbon(application);
        }
        catch (Exception ex)
        {
            TaskDialog.Show("OOO for Revit", $"Failed to load: {ex.Message}");
            return Result.Failed;
        }

        return Result.Succeeded;
    }

    public Result OnShutdown(UIControlledApplication application)
    {
        CaptureService.Shutdown(application);
        Client?.Dispose();
        Client = null;
        return Result.Succeeded;
    }

    public void ResetClient(string baseUrl)
    {
        Client?.Dispose();
        Client = new OooHttpClient(baseUrl);
    }

    internal void NotifyError(string message) =>
        TaskDialog.Show("OOO", message);

    internal void LogInfo(string message) =>
        System.Diagnostics.Debug.WriteLine(message);

    private static void CreateRibbon(UIControlledApplication app)
    {
        const string tabName = "OOO";
        try
        {
            app.CreateRibbonTab(tabName);
        }
        catch (Autodesk.Revit.Exceptions.ArgumentException)
        {
            // Tab already exists.
        }

        var panel = app.CreateRibbonPanel(tabName, "Echo");
        AddButton(panel, "Connect", typeof(OooConnectCommand),
            $"Bind this .rvt to OOO memory ({OooRevitPluginInfo.StatusPrefix})");
        AddButton(panel, "History", typeof(OooShowHistoryCommand),
            $"Dock OOO history inside Revit ({OooRevitPluginInfo.PluginVersion})");
        if (OooRevitFeature.LandEnabled)
            AddButton(panel, "Land", typeof(OooLandCommand), "Land on selected history record");
        AddButton(panel, "Disconnect", typeof(OooDisconnectCommand), "Unbind this document");
    }

    private static void AddButton(RibbonPanel panel, string name, Type commandType, string tooltip)
    {
        var button = new PushButtonData(
            commandType.Name,
            name,
            typeof(OooRevitApplication).Assembly.Location,
            commandType.FullName!)
        {
            ToolTip = tooltip,
        };
        panel.AddItem(button);
    }
}
