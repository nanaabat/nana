using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Paid beta: periodically revalidate the Esi subscription while connected, so a cancelled
/// subscription stops OOO mid-session (not just at the next connect). Also refreshes the
/// short-lived hosted-Core token before it expires.
/// </summary>
public static class AccessRecheckService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(15);
    private static Timer? _timer;
    private static int _running;

    public static void Start()
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (_timer is not null) return;
        _timer = new Timer(_ => Recheck(), null, Interval, Interval);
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
            if (!DocumentSession.AnyConnected()) return;

            var plugin = OooRhinoPlugin.Instance;
            if (plugin?.Client is null) return;

            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (gate.Ok)
            {
                // Keep the Core token fresh (6h TTL, refreshed every 15 min).
                plugin.Client.SetBearerToken(gate.CoreToken);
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
                RhinoApp.WriteLine("OOO: disconnected. Renew at Esi → /billing, then run OooConnect.");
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
