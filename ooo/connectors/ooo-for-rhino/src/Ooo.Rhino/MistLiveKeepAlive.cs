using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Keeps Mist live seat leases and presence fresh while a session is open (ADR-014 ~30s lease).
/// </summary>
internal static class MistLiveKeepAlive
{
    private static readonly object Gate = new();
    private static Timer? _timer;
    private static DocumentSession? _session;
    private static OooHttpClient? _client;

    public static void Start(OooHttpClient client, DocumentSession session)
    {
        Stop();
        lock (Gate)
        {
            _client = client;
            _session = session;
            _timer = new Timer(OnTick, null, TimeSpan.FromSeconds(12), TimeSpan.FromSeconds(12));
        }
    }

    public static void Stop()
    {
        Timer? timer;
        lock (Gate)
        {
            timer = _timer;
            _timer = null;
            _client = null;
            _session = null;
        }
        try { timer?.Dispose(); } catch { /* ignore */ }
    }

    private static void OnTick(object? _)
    {
        OooHttpClient? client;
        DocumentSession? session;
        lock (Gate)
        {
            client = _client;
            session = _session;
        }
        if (client is null || session is null) return;
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return;

        try
        {
            client.HeartbeatLiveAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!)
                .GetAwaiter()
                .GetResult();

            // Soft presence so Desk / Who's here stays warm.
            try
            {
                client.PostPresenceAsync(
                        session.ProjectId!,
                        session.Actor,
                        session.MistLiveDocumentId!,
                        session.TimelineId,
                        session.MistLiveIsMutator ? "live_mutate" : "live_observe",
                        tip: null)
                    .GetAwaiter()
                    .GetResult();
            }
            catch
            {
                // Presence is best-effort beside seat lease.
            }
        }
        catch (Exception ex)
        {
            var msg = ex.Message ?? "";
            if (msg.IndexOf("NOT_IN_SESSION", StringComparison.OrdinalIgnoreCase) >= 0
                || msg.IndexOf("403", StringComparison.OrdinalIgnoreCase) >= 0
                || msg.IndexOf("FORBIDDEN", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    MistCollabService.ClearLocalLive(session, "seat lost or revoked")));
                return;
            }
            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine($"OOO Mist: live heartbeat failed ({ex.Message})")));
        }
    }
}
