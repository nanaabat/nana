using System;
using System.Linq;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// WebSocket subscriber for live MistOps. HTTP poll remains a manual fallback.
/// Wave 6: auto-reconnect with seq resume (F1 / F3).
/// </summary>
internal static class MistLiveSocket
{
    private static readonly object Gate = new();
    private static CancellationTokenSource? _cts;
    private static ClientWebSocket? _socket;
    private static Task? _loop;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private static readonly TimeSpan[] ReconnectBackoffs =
    {
        TimeSpan.FromSeconds(1),
        TimeSpan.FromSeconds(2),
        TimeSpan.FromSeconds(5),
        TimeSpan.FromSeconds(10),
        TimeSpan.FromSeconds(20),
    };

    public static bool IsConnected
    {
        get
        {
            lock (Gate)
                return _socket?.State == WebSocketState.Open;
        }
    }

    public static void Start(OooHttpClient client, DocumentSession session)
    {
        Stop();
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return;

        var cts = new CancellationTokenSource();
        lock (Gate)
        {
            _cts = cts;
        }

        _loop = Task.Run(() => RunWithReconnectAsync(client, session, cts.Token), cts.Token);
    }

    public static void Stop()
    {
        CancellationTokenSource? cts;
        ClientWebSocket? socket;
        lock (Gate)
        {
            cts = _cts;
            socket = _socket;
            _cts = null;
            _socket = null;
            _loop = null;
        }

        try { cts?.Cancel(); } catch { /* ignore */ }
        try
        {
            if (socket?.State == WebSocketState.Open)
                socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "leave", CancellationToken.None)
                    .GetAwaiter().GetResult();
        }
        catch { /* ignore */ }
        try { socket?.Dispose(); } catch { /* ignore */ }
        try { cts?.Dispose(); } catch { /* ignore */ }
    }

    private static async Task RunWithReconnectAsync(
        OooHttpClient client,
        DocumentSession session,
        CancellationToken ct)
    {
        var attempt = 0;
        while (!ct.IsCancellationRequested)
        {
            // Session still open?
            if (string.IsNullOrEmpty(session.MistLiveSessionId))
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine(
                        "OOO Mist: live session closed — load durable head and rejoin when ready.")));
                return;
            }

            var connected = await RunOnceAsync(client, session, ct).ConfigureAwait(false);
            if (ct.IsCancellationRequested) return;

            if (!connected)
            {
                // Try HTTP backlog resync before next WS attempt (F1).
                try
                {
                    await MistCollabService.ResyncOpsFromSeqAsync(client, session)
                        .ConfigureAwait(false);
                }
                catch
                {
                    // ignore; reconnect loop continues
                }
            }

            var delay = ReconnectBackoffs[Math.Min(attempt, ReconnectBackoffs.Length - 1)];
            attempt = Math.Min(attempt + 1, ReconnectBackoffs.Length - 1);
            try
            {
                await Task.Delay(delay, ct).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                return;
            }
        }
    }

    /// <returns>true if a clean close happened after a successful connect; false on connect/receive failure.</returns>
    private static async Task<bool> RunOnceAsync(
        OooHttpClient client,
        DocumentSession session,
        CancellationToken ct)
    {
        var uri = BuildWsUri(client, session);
        if (uri is null) return false;

        using var ws = new ClientWebSocket();
        var token = client.BearerToken;
        if (!string.IsNullOrWhiteSpace(token))
            ws.Options.SetRequestHeader("Authorization", "Bearer " + token);

        try
        {
            await ws.ConnectAsync(uri, ct).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine(
                    $"OOO Mist: WebSocket connect failed ({ex.Message}); retrying from seq {session.MistLiveLastSeq}.")));
            return false;
        }

        lock (Gate)
            _socket = ws;

        RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            RhinoApp.WriteLine(
                $"OOO Mist: live WebSocket connected (since seq {session.MistLiveLastSeq}).");
            if (session.MistLiveIsMutator)
                OfflineGapGuards.OnLiveMutatorReturn(client, session);
        }));

        var buffer = new byte[64 * 1024];
        var sb = new StringBuilder();
        try
        {
            while (!ct.IsCancellationRequested && ws.State == WebSocketState.Open)
            {
                sb.Clear();
                WebSocketReceiveResult result;
                do
                {
                    result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct).ConfigureAwait(false);
                    if (result.MessageType == WebSocketMessageType.Close)
                        return true;
                    if (result.MessageType != WebSocketMessageType.Text)
                        continue;
                    sb.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
                } while (!result.EndOfMessage);

                var text = sb.ToString();
                if (string.IsNullOrWhiteSpace(text)) continue;
                HandleFrame(client, session, text);
            }
            return true;
        }
        catch (OperationCanceledException)
        {
            return true;
        }
        catch (Exception ex)
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine($"OOO Mist: WebSocket ended ({ex.Message}); will resync.")));
            return false;
        }
        finally
        {
            lock (Gate)
            {
                if (ReferenceEquals(_socket, ws))
                    _socket = null;
            }
        }
    }

    private static void HandleFrame(OooHttpClient client, DocumentSession session, string text)
    {
        try
        {
            using var doc = JsonDocument.Parse(text);
            var root = doc.RootElement;
            if (root.TryGetProperty("type", out var typeEl)
                && typeEl.ValueKind == JsonValueKind.String)
            {
                var type = typeEl.GetString() ?? "";
                if (string.Equals(type, "vault_tip", StringComparison.OrdinalIgnoreCase))
                {
                    var timeline = root.TryGetProperty("timeline_id", out var tl) ? tl.GetString() : null;
                    var head = root.TryGetProperty("head_record_id", out var hd) ? hd.GetString() : null;
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        MistCollabService.HandleVaultTip(session, timeline, head)));
                    return;
                }
                if (string.Equals(type, "ejected", StringComparison.OrdinalIgnoreCase))
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        RhinoApp.WriteLine("OOO Mist: a peer was ejected from this canvas.")));
                    return;
                }
                if (!string.Equals(type, "ops", StringComparison.OrdinalIgnoreCase))
                    return;
            }

            if (!root.TryGetProperty("ops", out var opsEl) || opsEl.ValueKind != JsonValueKind.Array)
                return;

            var ops = JsonSerializer.Deserialize<MistOpDto[]>(opsEl.GetRawText(), JsonOptions)
                      ?? Array.Empty<MistOpDto>();
            if (ops.Length == 0) return;

            RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                var rhinoDoc = RhinoDoc.ActiveDoc;
                if (rhinoDoc is null) return;
                var fresh = Array.FindAll(ops, o => o.Seq > session.MistLiveLastSeq);
                if (fresh.Length == 0) return;
                var applied = MistOpApply.ApplyOps(
                    rhinoDoc,
                    session,
                    fresh,
                    observeTint: !session.MistLiveIsMutator,
                    client);
                session.MistLiveLastSeq = Math.Max(session.MistLiveLastSeq, fresh.Max(o => o.Seq));
                if (applied > 0)
                    RhinoApp.WriteLine($"OOO Mist: WS applied {applied}/{fresh.Length} op(s) - seq {session.MistLiveLastSeq}");
            }));
        }
        catch (Exception ex)
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine($"OOO Mist: WS frame error ({ex.Message})")));
        }
    }

    private static Uri? BuildWsUri(OooHttpClient client, DocumentSession session)
    {
        try
        {
            var http = client.BaseAddress;
            var builder = new UriBuilder(http)
            {
                Scheme = string.Equals(http.Scheme, "https", StringComparison.OrdinalIgnoreCase) ? "wss" : "ws",
                Path = $"v1/projects/{session.ProjectId}/documents/{Uri.EscapeDataString(session.MistLiveDocumentId!)}/live/{session.MistLiveSessionId}/ws",
                Query = $"since={session.MistLiveLastSeq}",
            };
            return builder.Uri;
        }
        catch
        {
            return null;
        }
    }
}
