using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.PlugIns;
using Rhino.UI;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>OOO for Rhino — MVP 1A: spatial capture + history panel (Land in 1B).</summary>
[Guid("4E8F1A2B-3C5D-4E6F-9A0B-1C2D3E4F5A6B")]
public class OooRhinoPlugin : PlugIn
{
    public static OooRhinoPlugin Instance { get; private set; } = null!;

    public OooHttpClient? Client { get; private set; }

    /// <summary>Point the Core client at a new endpoint (after Esi session gate).</summary>
    public void ResetClient(string baseUrl)
    {
        Client?.Dispose();
        Client = new OooHttpClient(baseUrl);
    }

    public OooRhinoPlugin()
    {
        Instance = this;
    }

    protected override LoadReturnCode OnLoad(ref string errorMessage)
    {
        // Prefer hosted Core from ~/.esi/config.json (Echo/ORWD Setup).
        // Only honor OOO_API when it is an explicit non-localhost override (local Core dev).
        var fromEnv = Environment.GetEnvironmentVariable("OOO_API");
        var fromConfig = EsiPlatformClient.ConfiguredCoreEndpoint;
        var envIsLocal =
            !string.IsNullOrWhiteSpace(fromEnv)
            && (fromEnv!.IndexOf("127.0.0.1", StringComparison.OrdinalIgnoreCase) >= 0
                || fromEnv.IndexOf("localhost", StringComparison.OrdinalIgnoreCase) >= 0);
        var baseUrl = !string.IsNullOrWhiteSpace(fromConfig) && (string.IsNullOrWhiteSpace(fromEnv) || envIsLocal)
            ? fromConfig
            : (fromEnv
                ?? fromConfig
                ?? "http://127.0.0.1:8080");
        try
        {
            Client = new OooHttpClient(baseUrl);
            OooHttpClient.LocalPoolPut = (projectId, hash, bytes) =>
                LocalGeometryPool.Put(projectId, hash, bytes);
            OooHttpClient.LocalPoolGet = (projectId, hash) =>
                LocalGeometryPool.TryGet(projectId, hash, out var bytes) ? bytes : null;
            CaptureService.Initialize();
            MaterialCaptureService.Initialize();
            RhinoDoc.EndOpenDocument += OnEndOpenDocument;
            RhinoDoc.EndSaveDocument += OnEndSaveDocument;
            RhinoDoc.CloseDocument += OnCloseDocument;
            Panels.RegisterPanel(
                this,
                typeof(HistoryPanel),
                "OOO History",
                System.Drawing.SystemIcons.Information,
                PanelType.PerDoc);
            RhinoApp.WriteLine($"OOO for Rhino v{OooPluginInfo.EchoSetupVersion} loaded. API: {baseUrl} (anchor: per-file .ooo/<name>.json)");
            if (EsiPlatformClient.IsConfigured)
            {
                var signedIn = !string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken);
                var hasRefresh = EsiPlatformClient.HasRefreshToken;
                RhinoApp.WriteLine(
                    $"Esi Echo: {EsiPlatformClient.AppUrl} — signed in: {signedIn}"
                    + (hasRefresh ? ", refreshToken: yes" : ", refreshToken: MISSING")
                    + (signedIn
                        ? " — open a saved .3dm to resume History; OooConnect reuses this vault."
                        : " — re-run Echo Setup from /echo while signed in."));
                AccessRecheckService.Start();
                HostModelLiveSyncService.Start();
            }
            else
            {
                RhinoApp.WriteLine("Esi sync: OFF — install Echo Setup from your Esi site (/echo) to sync Studio.");
            }
            RhinoApp.WriteLine(OooRhinoFeature.LandEnabled
                ? "Mode: MVP 1B–1D (Land on — spatial + appearance + geometry). Commands: OooConnect, OooVersion, OooEsiStatus, OooShowHistory, OooLand, OooHistory"
                : "Mode: MVP 1A (see history — Land off). Commands: OooConnect, OooVersion, OooEsiStatus, OooShowHistory, OooHistory");
            RhinoApp.WriteLine("Recovery: OooRecover (restore a lost/unsaved session). Crash prompt on Untitled reopen when a session was not closed cleanly.");
            RhinoApp.WriteLine("Self-test: OooSelfTest. Mist live smoke: OooMistSelfTest.");
            RhinoApp.WriteLine("Branches: fork from the past to name a creative future (OooRenameBranch or History panel Rename).");
            RhinoApp.WriteLine("Marriage: OooMergeBranch — fold a branch back into a parent line (choose ancestor when nested).");
            RhinoApp.WriteLine("Mist: History Start live / Join live (auto), Claim seat, Snap / Checkpoint. Pilot doc id = primary.");
            RhinoApp.WriteLine("Trace appearance: OooTraceAppearance (debug sudden color/material).");
            RhinoApp.WriteLine("Set OOO_MVP1B=1 to enable Land for MVP 1B testing.");
            if (OooRhinoFeature.ForwardEnabled)
            {
                RhinoApp.WriteLine(
                    "ORWD: ON — New explore, CAD suggestions (History panel). Commands: OooNewExplore, OooReturnToMain.");
            }
            else
            {
                RhinoApp.WriteLine(
                    "ORWD: OFF — run ORWD Setup from Esi (/echo Step 2) or set OOO_FORWARD=1.");
            }
        }
        catch (Exception ex)
        {
            errorMessage = ex.Message;
            return LoadReturnCode.ErrorShowDialog;
        }
        return LoadReturnCode.Success;
    }

    private void OnEndOpenDocument(object? sender, DocumentOpenEventArgs e)
    {
        ConnectService.TryAutoConnectOnOpen(e.Document);
        CrashRecoveryService.TryPromptRecoverUntitled(e.Document);
    }

    private void OnEndSaveDocument(object? sender, DocumentSaveEventArgs e)
    {
        if (e.Document is null) return;
        SaveSyncService.OnDocumentSaved(e.Document, Client, e.FileName);
    }

    private void OnCloseDocument(object? sender, DocumentEventArgs e)
    {
        var session = DocumentSession.ForDocument(e.Document.RuntimeSerialNumber);
        if (!string.IsNullOrEmpty(session.ProjectId))
        {
            SessionJournal.MarkClosedClean(session.ProjectId, e.Document.Name, e.Document.Path);
        }
        DocumentSession.RemoveDocument(e.Document.RuntimeSerialNumber);
    }

    protected override void OnShutdown()
    {
        AccessRecheckService.Stop();
        RhinoDoc.EndOpenDocument -= OnEndOpenDocument;
        RhinoDoc.EndSaveDocument -= OnEndSaveDocument;
        RhinoDoc.CloseDocument -= OnCloseDocument;
        CaptureService.Shutdown();
        MaterialCaptureService.Shutdown();
        Client?.Dispose();
        Client = null;
    }
}
