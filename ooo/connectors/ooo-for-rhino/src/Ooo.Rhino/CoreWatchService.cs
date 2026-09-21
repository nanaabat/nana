using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Watches OOO Core health. On down: soft-pause capture (geometry stays), page ESI team
/// via Esi report API. On up: auto-resume within ~1s. No scary command-line spam for users.
/// </summary>
public static class CoreWatchService
{
    private static readonly TimeSpan HealthyInterval = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan DownInterval = TimeSpan.FromSeconds(1);
    private static readonly TimeSpan FirstTick = TimeSpan.FromSeconds(8);

    private static Timer? _timer;
    private static int _running;
    private static int _coreDown;
    private static int _reportedDown;

    /// <summary>True while Core health poll is failing (AccessRecheck must not clear this pause).</summary>
    public static bool IsCoreDown => Volatile.Read(ref _coreDown) == 1;

    public static void Start()
    {
        if (_timer is not null) return;
        _timer = new Timer(_ => Tick(), null, FirstTick, HealthyInterval);
    }

    public static void Stop()
    {
        _timer?.Dispose();
        _timer = null;
    }

    private static void SetInterval(TimeSpan interval)
    {
        _timer?.Change(interval, interval);
    }

    private static void Tick()
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            if (!DocumentSession.AnyConnected()) return;

            var plugin = OooRhinoPlugin.Instance;
            if (plugin?.Client is null) return;

            bool healthy;
            try
            {
                healthy = plugin.Client.HealthAsync().GetAwaiter().GetResult();
            }
            catch
            {
                healthy = false;
            }

            var endpoint = plugin.Client.BaseAddress.ToString().TrimEnd('/');

            if (!healthy)
            {
                // Do not pause capture: Wave 2 journals locally and flushes when Core returns.
                if (Interlocked.Exchange(ref _coreDown, 1) == 0)
                {
                    SetInterval(DownInterval);
                    HistoryPanelHost.RefreshAll();
                    OooLog.Debug($"OOO: Core unreachable at {endpoint} (capture journals locally).");
                }

                // Page ESI team once per outage (deduped server-side). Never alarm the CAD user.
                if (EsiPlatformClient.IsConfigured
                    && !plugin.LocalDevOverrideActive
                    && Interlocked.Exchange(ref _reportedDown, 1) == 0)
                {
                    EsiPlatformClient.ReportCoreHealthFireAndForget(
                        "down",
                        endpoint,
                        "rhino_health_poll");
                    EsiPlatformClient.EmitFireAndForget("core.unreachable", new System.Collections.Generic.Dictionary<string, object>
                    {
                        ["endpoint"] = endpoint,
                    });
                }
                return;
            }

            // Healthy transport — still verify bound vaults exist (Render wipe keeps /health green).
            try
            {
                VaultReachability.WatchConnectedVaults(plugin.Client);
            }
            catch
            {
                // never crash Rhino from vault probe
            }

            if (VaultReachability.IsVaultMissing)
            {
                // Keep soft-pause; do not treat healthy /health as "all clear".
                return;
            }

            // Healthy
            var wasDown = Interlocked.Exchange(ref _coreDown, 0) == 1;
            if (wasDown || Interlocked.Exchange(ref _reportedDown, 0) == 1)
            {
                SetInterval(HealthyInterval);
                if (EsiPlatformClient.IsConfigured && !plugin.LocalDevOverrideActive)
                {
                    EsiPlatformClient.ReportCoreHealthFireAndForget("up", endpoint, "rhino_health_poll");
                    EsiPlatformClient.EmitFireAndForget("core.recovered", new System.Collections.Generic.Dictionary<string, object>
                    {
                        ["endpoint"] = endpoint,
                    });
                }

                // Refresh Core bearer so capture resumes without Connect (dc).
                if (EsiPlatformClient.IsConfigured && !plugin.LocalDevOverrideActive)
                {
                    try
                    {
                        var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
                        if (gate.Ok)
                            plugin.Client.SetBearerToken(gate.CoreToken);
                    }
                    catch
                    {
                        // Resume capture even if token refresh soft-fails; AccessRecheck will retry.
                    }
                }

                DocumentSession.ClearAccessPause();
                HistoryPanelHost.RefreshAll();
                OooLog.Debug($"OOO: Core recovered at {endpoint}.");
                CaptureJournalFlushService.RequestFlush("core_recovered");
                if (!plugin.LocalDevOverrideActive)
                    EsiOutboxFlushService.RequestFlush("core_recovered");
            }
        }
        catch
        {
            // never crash Rhino
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }
}
