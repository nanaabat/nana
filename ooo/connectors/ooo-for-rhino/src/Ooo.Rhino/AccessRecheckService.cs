using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Keeps Esi JWT + hosted Core tokens warm so idle Rhino sessions can resume History
/// without re-running Echo Setup / OooConnect (which used to look like wiped history).
/// Also revalidates paid beta while connected.
/// </summary>
public static class AccessRecheckService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan FirstTick = TimeSpan.FromSeconds(45);
    private static Timer? _timer;
    private static int _running;
    private static int _warnedMissingRefresh;

    public static void Start()
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (_timer is not null) return;
        _timer = new Timer(_ => Recheck(), null, FirstTick, Interval);
    }

    public static void Stop()
    {
        _timer?.Dispose();
        _timer = null;
    }

    private static void Recheck()
    {
        // Skip if the previous recheck is still in flight (slow network).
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
                        RhinoApp.WriteLine(
                            "OOO: no refreshToken in ~/.esi/config.json — after long idle you may need "
                            + "Echo Setup again from tryesi.com /echo (download while signed in). "
                            + "Re-download once so History can resume without OooConnect wiping the past.");
                    }));
                }
            }
            else
            {
                // Keep JWT warm even when no document is connected (Rhino left open overnight).
                EsiPlatformClient.EnsureAccessTokenFreshAsync().GetAwaiter().GetResult();
            }

            if (!DocumentSession.AnyConnected()) return;

            var plugin = OooRhinoPlugin.Instance;
            if (plugin?.Client is null) return;

            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (gate.Ok)
            {
                // Keep the Core token fresh (6h TTL, refreshed on this timer).
                plugin.Client.SetBearerToken(gate.CoreToken);
                if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                    && !string.Equals(
                        plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                        gate.OooEndpoint.TrimEnd('/'),
                        StringComparison.OrdinalIgnoreCase))
                {
                    // Do not silently switch Core mid-session — that orphans history.
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                    {
                        RhinoApp.WriteLine(
                            $"OOO: Esi now points at {gate.OooEndpoint} but this session uses "
                            + $"{plugin.Client.BaseAddress.ToString().TrimEnd('/')} — "
                            + "stay on the current Core so History is preserved. "
                            + "Reconnect only if you intentionally moved environments.");
                    }));
                }
                return;
            }

            // Try one token refresh before hard disconnect (Supabase JWT may have expired).
            if (gate.AccessDenied
                && EsiPlatformClient.TryRefreshAccessTokenAsync().GetAwaiter().GetResult())
            {
                gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
                if (gate.Ok)
                {
                    plugin.Client.SetBearerToken(gate.CoreToken);
                    return;
                }
            }

            // Transient network failures must not kill a working session — only an
            // explicit denial from Esi (subscription inactive / sign-in expired) does.
            if (!gate.AccessDenied) return;

            DocumentSession.DisconnectAll();
            plugin.Client.SetBearerToken(null);
            RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                RhinoApp.WriteLine($"OOO: access ended — {gate.Message}");
                RhinoApp.WriteLine(
                    "OOO: disconnected. Renew at Esi → /billing or re-download Echo Setup from /echo "
                    + "(keeps refreshToken). Then open the same .3dm — OooConnect should resume History, not replace it.");
                HistoryPanelHost.RefreshAll();
            }));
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
