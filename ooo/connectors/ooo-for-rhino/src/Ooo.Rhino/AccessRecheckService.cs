using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Keeps Esi JWT + hosted Core tokens warm so idle Rhino sessions can resume History
/// without re-running Echo Setup. Auth failures soft-pause (geometry stays).
/// Core reachability is owned by <see cref="CoreWatchService"/> (1s resume, team-only alerts).
/// </summary>
public static class AccessRecheckService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan FirstTick = TimeSpan.FromSeconds(45);
    private static Timer? _timer;
    private static int _running;
    private static int _warnedMissingRefresh;
    private static int _authPausedWarned;

    public static void Start()
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (_timer is not null) return;
        _timer = new Timer(_ => Recheck(), null, FirstTick, Interval);
        CoreWatchService.Start();
    }

    public static void Stop()
    {
        _timer?.Dispose();
        _timer = null;
    }

    private static void Recheck()
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            if (!EsiPlatformClient.IsConfigured) return;

            if (!EsiPlatformClient.HasRefreshToken)
            {
                if (Interlocked.Exchange(ref _warnedMissingRefresh, 1) == 0)
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                    {
                        OooLog.Info(
                            "OOO: need Echo Setup once (missing refreshToken). "
                            + "Download from Esi -> /echo while signed in.");
                    }));
                }
            }
            else
            {
                EsiPlatformClient.EnsureAccessTokenFreshAsync().GetAwaiter().GetResult();
            }

            if (!DocumentSession.AnyConnected()) return;

            var plugin = OooRhinoPlugin.Instance;
            if (plugin?.Client is null) return;

            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (gate.Ok)
            {
                plugin.Client.SetBearerToken(gate.CoreToken);
                Interlocked.Exchange(ref _authPausedWarned, 0);
                if (!CoreWatchService.IsCoreDown && !VaultReachability.IsVaultMissing)
                    DocumentSession.ClearAccessPause();

                if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                    && !string.Equals(
                        plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                        gate.OooEndpoint.TrimEnd('/'),
                        StringComparison.OrdinalIgnoreCase))
                {
                    OooLog.Debug(
                        $"OOO: Esi points at {gate.OooEndpoint} but session uses "
                        + $"{plugin.Client.BaseAddress.ToString().TrimEnd('/')} (keeping current Core).");
                }
                return;
            }

            if (gate.AccessDenied
                && EsiPlatformClient.TryRefreshAccessTokenAsync().GetAwaiter().GetResult())
            {
                gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
                if (gate.Ok)
                {
                    plugin.Client.SetBearerToken(gate.CoreToken);
                    Interlocked.Exchange(ref _authPausedWarned, 0);
                    if (!CoreWatchService.IsCoreDown && !VaultReachability.IsVaultMissing)
                        DocumentSession.ClearAccessPause();
                    return;
                }
            }

            if (!gate.AccessDenied) return;

            plugin.Client.SetBearerToken(null);
            DocumentSession.PauseAllAccess("sync paused");
            if (Interlocked.Exchange(ref _authPausedWarned, 1) == 0)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    OooLog.Info("OOO: sync paused. Re-run Echo Setup from Esi -> /echo, then OooConnect.");
                    OooLog.Debug($"OOO: auth detail - {gate.Message}");
                    HistoryPanelHost.RefreshAll();
                }));
            }
        }
        catch
        {
            // Recheck must never crash Rhino.
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }
}
