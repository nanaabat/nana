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
            // Reference full literals so Release .rhp keeps contiguous stamps for Assert / du.
            OooLog.Info(OooPluginInfo.PluginBinaryMarker);
            RhinoApp.WriteLine(OooPluginInfo.BootBanner);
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
                "Doud",
                System.Drawing.SystemIcons.Information,
                PanelType.PerDoc);
            try
            {
                Panels.OpenPanel(HistoryPanel.PanelId);
            }
            catch (Exception ex)
            {
                OooLog.Debug($"Dood panel open skipped: {ex.Message}");
            }
            if (EsiPlatformClient.IsConfigured && !LocalDevOverrideActive)
            {
                var signedIn = !string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken)
                    || EsiPlatformClient.HasDeviceLease;
                if (!signedIn)
                {
                    OooLog.Info(
                        "Doud: parking permit missing. Install Doud from Esi -> /dood (while signed in).");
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
                    : "Doud: install from Esi -> /dood to sync History.");
            }
            // Core capture services are required for both hosted and local development sessions.
            CoreWatchService.Start();
            CaptureJournalFlushService.Start();
            AutoSealService.Start();
            OooLog.Debug(OooRhinoFeature.LandEnabled
                ? "Mode: MVP 1B-1D (Land on)."
                : "Mode: MVP 1A (Land off).");
            EchoHotkeys.RegisterDefaults();
            // Soft open once per session so Dood is visible when Rhino starts.
            // User can still close the panel; we do not re-open later in this process.
            try
            {
                Panels.OpenPanel(HistoryPanel.PanelId);
                OooLog.Debug("Dood panel opened on first Idle.");
            }
            catch (Exception openEx)
            {
                OooLog.Debug($"Dood panel auto-open skipped: {openEx.Message}");
            }
            DoodUpdateService.CheckInBackground(announceBubble: true);
            // Pre-warm hosted Core on Idle so first Connect (dc) is not a cold-start wait.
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
                "Commands: Dood (Doud panel), DoodConnect (dc / Ctrl+Alt+C), DoodSeal (ds / Ctrl+Alt+S).");
            // Doud voice build only: listen after load, no welcome line. Quiet build skips this.
            HeyDoodCommand.AutoStartIfVoiceBuild();
            if (OooRhinoFeature.ForwardEnabled)
                OooLog.Debug("ORWD: ON");
            if (OooRhinoFeature.TraceEnabled)
                OooLog.Debug("Trace: ON (OooTrace / Push / Flip / Carry)");
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO post-load init failed: {ex.Message}");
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
        HeyDoodVoice.Stop();
        HeyDoodOverlay.Hide();
        HeyDoodTurn.Hide();
        CaptureService.Shutdown();
        MaterialCaptureService.Shutdown();
        Client?.Dispose();
        Client = null;
    }
}
