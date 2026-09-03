using System;
using System.Threading.Tasks;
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

    /// <summary>
    /// True when this Rhino process explicitly requested a loopback Core through OOO_API.
    /// A saved Esi profile remains intact, but hosted auth/watch services stay out of the
    /// local development session.
    /// </summary>
    internal bool LocalDevOverrideActive { get; private set; }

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
        var fromEnv = Environment.GetEnvironmentVariable("OOO_API");
        var fromConfig = EsiPlatformClient.ConfiguredCoreEndpoint;
        LocalDevOverrideActive = CoreEndpointPolicy.HasExplicitLocalOverride(fromEnv);
        var baseUrl = CoreEndpointPolicy.ResolveInitialEndpoint(fromEnv, fromConfig);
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
            RhinoDoc.BeginSaveDocument += OnBeginSaveDocument;
            RhinoDoc.EndSaveDocument += OnEndSaveDocument;
            RhinoDoc.CloseDocument += OnCloseDocument;
            // Defer UI/panel + Esi background services until Rhino finishes plugin loading.
            // RegisterPanel / starting watchers inside OnLoad can trigger nested LoadPlugIn and
            // fail with: "LoadPlugIn cannot be called while a plug-in is being loaded."
            RhinoApp.Idle += OnFirstIdleAfterLoad;
            RhinoApp.WriteLine($"OOO for Rhino v{OooPluginInfo.EchoSetupVersion} loaded. API: {baseUrl} (anchor: .tv/<name>.json · legacy .ooo ok)");
            RhinoApp.WriteLine("OOO session tests: type SessionTest  (or OooManualSessionTest)");
        }
        catch (Exception ex)
        {
            errorMessage = ex.Message;
            return LoadReturnCode.ErrorShowDialog;
        }
        return LoadReturnCode.Success;
    }

    private void OnFirstIdleAfterLoad(object? sender, EventArgs e)
    {
        RhinoApp.Idle -= OnFirstIdleAfterLoad;
        try
        {
            Panels.RegisterPanel(
                this,
                typeof(HistoryPanel),
                "OOO History",
                System.Drawing.SystemIcons.Information,
                PanelType.PerDoc);
            if (EsiPlatformClient.IsConfigured && !LocalDevOverrideActive)
            {
                var signedIn = !string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken);
                var hasRefresh = EsiPlatformClient.HasRefreshToken;
                if (!signedIn || !hasRefresh)
                {
                    OooLog.Info(
                        "OOO: need Echo Setup once from Esi -> /echo (while signed in).");
                }
                else
                {
                    OooLog.Debug(
                        $"Esi Echo: {EsiPlatformClient.AppUrl} - signed in, refreshToken ok.");
                }
                AccessRecheckService.Start();
                HostModelLiveSyncService.Start();
                EsiOutboxFlushService.Start();
            }
            else
            {
                OooLog.Info(LocalDevOverrideActive
                    ? $"OOO: local Core override active at {Client?.BaseAddress}; hosted Esi sync is paused."
                    : "OOO: install Echo Setup from Esi -> /echo to sync History.");
            }
            // Core capture services are required for both hosted and local development sessions.
            CoreWatchService.Start();
            CaptureJournalFlushService.Start();
            AutoSealService.Start();
            OooLog.Debug(OooRhinoFeature.LandEnabled
                ? "Mode: MVP 1B-1D (Land on)."
                : "Mode: MVP 1A (Land off).");
            EchoHotkeys.RegisterDefaults();
            // Pre-warm hosted Core on Idle so first OooConnect is not a cold-start wait.
            var wakeClient = Client;
            if (wakeClient is not null)
            {
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await wakeClient.WakeAsync(TimeSpan.FromSeconds(60)).ConfigureAwait(false);
                    }
                    catch
                    {
                        // Connect will surface a clear error if Core stays down.
                    }
                });
            }
            OooLog.Debug(
                "Commands: Ooo (new vault / Ctrl+Alt+O), OooConnect (Connect / Ctrl+Alt+C), "
                + "OooShowHistory (History / Ctrl+Alt+H), "
                + "OooHistoryGo (HistoryGo / Ctrl+Alt+G · S/M · ↑↓ · Enter), "
                + "OooSeal (Ctrl+Alt+S / Seal), StayOnMain / BranchMerge|Join / BranchExplore|MakeBranch, "
                + "OooKnife, Zip, OooLand, OooRecover, SessionTest / OooManualSessionTest.");
            if (OooRhinoFeature.ForwardEnabled)
                OooLog.Debug("ORWD: ON");
            if (OooRhinoFeature.TraceEnabled)
                OooLog.Debug("Trace: ON (OooTrace / Push / Flip / Carry)");
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO post-load init failed: {ex.Message}");
        }
    }

    private void OnEndOpenDocument(object? sender, DocumentOpenEventArgs e)
    {
        ConnectService.TryAutoConnectOnOpen(e.Document);
        CrashRecoveryService.TryPromptRecoverUntitled(e.Document);
    }

    private void OnBeginSaveDocument(object? sender, DocumentSaveEventArgs e)
    {
        // Keep .3dm light: strip hidden Seal/Moment warm cache before write.
        if (e.Document is null) return;
        try { SealGeometryCache.StripForSave(e.Document); }
        catch (Exception ex) { OooLog.Debug($"OOO Seal cache strip on save: {ex.Message}"); }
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
            OfflineGapGuards.ReleaseInstanceLock();
        }
        DocumentSession.RemoveDocument(e.Document.RuntimeSerialNumber);
        ConnectPromptService.ClearForDocument(e.Document.RuntimeSerialNumber);
    }

    protected override void OnShutdown()
    {
        RhinoApp.Idle -= OnFirstIdleAfterLoad;
        AccessRecheckService.Stop();
        HostModelLiveSyncService.Stop();
        EsiOutboxFlushService.Stop();
        CaptureJournalFlushService.Stop();
        CoreWatchService.Stop();
        OfflineGapGuards.ReleaseInstanceLock();
        RhinoDoc.EndOpenDocument -= OnEndOpenDocument;
        RhinoDoc.BeginSaveDocument -= OnBeginSaveDocument;
        RhinoDoc.EndSaveDocument -= OnEndSaveDocument;
        RhinoDoc.CloseDocument -= OnCloseDocument;
        CaptureService.Shutdown();
        MaterialCaptureService.Shutdown();
        Client?.Dispose();
        Client = null;
    }
}
