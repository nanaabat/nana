using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;

namespace Ooo.Client;

/// <summary>
/// Esi platform session + analytics (paid beta). Optional — when <see cref="IsConfigured"/> is false,
/// Rhino uses <c>OOO_API</c> directly with no subscription gate.
/// </summary>
public static class EsiPlatformClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    private static string? _cachedToken;

    public static string? AppUrl
    {
        get
        {
            var fromConfig = TryLoadConfig()?.AppUrl;
            if (!string.IsNullOrWhiteSpace(fromConfig)) return NormalizeBaseUrl(fromConfig);
            return NormalizeBaseUrl(Environment.GetEnvironmentVariable("ESI_APP_URL")
                         ?? Environment.GetEnvironmentVariable("OOO_ESI_URL"));
        }
    }

    public static bool IsConfigured => !string.IsNullOrWhiteSpace(AppUrl);

    /// <summary>Hosted OOO Core URL from ~/.esi/config.json (written by Echo Setup).</summary>
    public static string? ConfiguredCoreEndpoint
    {
        get
        {
            var fromConfig = TryLoadConfig()?.OooEndpoint;
            if (!string.IsNullOrWhiteSpace(fromConfig)) return NormalizeBaseUrl(fromConfig);
            return null;
        }
    }

    private sealed class EsiLocalConfig
    {
        public string? AppUrl { get; set; }
        public string? AccessToken { get; set; }
        public string? OooEndpoint { get; set; }
    }

    private static EsiLocalConfig? TryLoadConfig()
    {
        try
        {
            var path = ConfigFilePath();
            if (!File.Exists(path)) return null;
            return JsonSerializer.Deserialize<EsiLocalConfig>(File.ReadAllText(path), JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    public static string ConfigDir() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".esi");

    public static string ConfigFilePath() => Path.Combine(ConfigDir(), "config.json");

    public static string TokenFilePath() => Path.Combine(ConfigDir(), "access_token");

    public static string? AccessToken
    {
        get
        {
            if (!string.IsNullOrWhiteSpace(_cachedToken)) return _cachedToken;
            var fromConfig = TryLoadConfig()?.AccessToken;
            if (!string.IsNullOrWhiteSpace(fromConfig))
            {
                _cachedToken = fromConfig.Trim();
                return _cachedToken;
            }
            var env = Environment.GetEnvironmentVariable("ESI_ACCESS_TOKEN")
                      ?? Environment.GetEnvironmentVariable("OOO_ESI_TOKEN");
            if (!string.IsNullOrWhiteSpace(env))
            {
                _cachedToken = env.Trim();
                return _cachedToken;
            }

            try
            {
                var path = TokenFilePath();
                if (File.Exists(path))
                {
                    var t = File.ReadAllText(path).Trim();
                    if (!string.IsNullOrEmpty(t))
                    {
                        _cachedToken = t;
                        return _cachedToken;
                    }
                }
            }
            catch
            {
                // ignore
            }

            return null;
        }
        set => _cachedToken = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    public sealed class VaultLinkResponse
    {
        public string VaultId { get; set; } = "";
        public string EsiProjectId { get; set; } = "";
        public string EsiProjectUrl { get; set; } = "";
    }

    /// <summary>Bind OOO vault to Esi project — same memory online and in Rhino.</summary>
    public static async Task<VaultLinkResponse?> LinkVaultAsync(
        string vaultId,
        string? title = null,
        CancellationToken ct = default)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(AccessToken)) return null;
        using var http = CreateAuthedHttp(AppUrl!, AccessToken!);
        var body = new Dictionary<string, string?> { ["vault_id"] = vaultId, ["title"] = title };
        var resp = await http.PostAsJsonAsync("api/ooo/projects/link", body, JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return null;
        return await resp.Content.ReadFromJsonAsync<VaultLinkResponse>(JsonOptions, ct).ConfigureAwait(false);
    }

    /// <summary>Mirror one OOO record to Esi Time Machine (moment).</summary>
    public static void SyncMomentFireAndForget(
        string vaultId,
        string recordId,
        string timelineId,
        string? label,
        string? actor,
        string? command,
        string? branchLabel)
    {
        if (!IsConfigured) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await SyncMomentAsync(vaultId, recordId, timelineId, label, actor, command, branchLabel)
                    .ConfigureAwait(false);
            }
            catch
            {
                // mirror must not break modeling
            }
        });
    }

    public static async Task SyncMomentAsync(
        string vaultId,
        string recordId,
        string timelineId,
        string? label,
        string? actor,
        string? command,
        string? branchLabel,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)) return;

        using var http = CreateAuthedHttp(appUrl, token);
        var body = new Dictionary<string, string?>
        {
            ["vault_id"] = vaultId,
            ["record_id"] = recordId,
            ["timeline_id"] = timelineId,
            ["label"] = label,
            ["actor"] = actor,
            ["command"] = command,
            ["branch_label"] = branchLabel,
        };
        var resp = await http.PostAsJsonAsync("api/ooo/chronicle/moments", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    public static void EmitDisconnect()
    {
        EmitFireAndForget("connect.disconnected");
    }

    public sealed class OooSessionResponse
    {
        [JsonPropertyName("ready")]
        public bool Ready { get; set; }

        [JsonPropertyName("block_reason")]
        public string? BlockReason { get; set; }

        [JsonPropertyName("ooo_endpoint")]
        public string OooEndpoint { get; set; } = "";

        /// <summary>Short-lived bearer token the hosted Core requires (paid beta).</summary>
        [JsonPropertyName("core_token")]
        public string? CoreToken { get; set; }

        [JsonPropertyName("subscription")]
        public SubscriptionPayload? Subscription { get; set; }
    }

    public sealed class SubscriptionPayload
    {
        [JsonPropertyName("status")]
        public string Status { get; set; } = "";

        [JsonPropertyName("active")]
        public bool Active { get; set; }
    }

    public sealed class ConnectGateResult
    {
        public bool Ok { get; set; }
        public string Message { get; set; } = "";
        public string? OooEndpoint { get; set; }
        public string? CoreToken { get; set; }
        public OooSessionResponse? Session { get; set; }

        /// <summary>
        /// True when Esi explicitly denied access (expired sign-in or inactive subscription) —
        /// as opposed to a transient network failure. Callers may hard-disconnect on this.
        /// </summary>
        public bool AccessDenied { get; set; }
    }

    public static async Task<ConnectGateResult> EnsureConnectAllowedAsync(CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl))
            return new ConnectGateResult { Ok = true };

        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(token))
        {
            return new ConnectGateResult
            {
                Ok = false,
                Message =
                    "Esi sign-in required — open Esi → Connect OOO for Rhino to authorize this machine, "
                    + $"or save config to {ConfigFilePath()}",
            };
        }

        try
        {
            using var http = CreateAuthedHttp(appUrl, token);
            var resp = await http.GetAsync("api/ooo/session", ct).ConfigureAwait(false);
            if (resp.StatusCode == System.Net.HttpStatusCode.Unauthorized)
            {
                return new ConnectGateResult
                {
                    Ok = false,
                    AccessDenied = true,
                    Message = "Esi session expired — sign in again and refresh ESI_ACCESS_TOKEN.",
                };
            }

            resp.EnsureSuccessStatusCode();
            var session = await resp.Content.ReadFromJsonAsync<OooSessionResponse>(JsonOptions, ct)
                .ConfigureAwait(false);
            if (session is null)
                return new ConnectGateResult { Ok = false, Message = "Esi returned an empty session." };

            if (!session.Ready)
            {
                var reason = session.BlockReason ?? "subscription_inactive";
                var billing = $"{appUrl.TrimEnd('/')}/billing";
                var msg = reason switch
                {
                    "subscription_missing" =>
                        $"Paid beta access required ($20/mo). Subscribe at {billing}",
                    _ =>
                        $"Esi subscription not active ({session.Subscription?.Status ?? reason}). Manage billing at {billing}",
                };
                EmitFireAndForget("connect.failed", new Dictionary<string, object>
                {
                    ["reason"] = reason,
                    ["subscription_status"] = session.Subscription?.Status ?? "",
                });
                return new ConnectGateResult
                {
                    Ok = false,
                    AccessDenied = true,
                    Message = msg,
                    Session = session,
                };
            }

            var endpoint = string.IsNullOrWhiteSpace(session.OooEndpoint)
                ? Environment.GetEnvironmentVariable("OOO_API") ?? "http://127.0.0.1:8080"
                : session.OooEndpoint;

            EmitFireAndForget("connect.succeeded", new Dictionary<string, object>
            {
                ["subscription_status"] = session.Subscription?.Status ?? "active",
            });

            return new ConnectGateResult
            {
                Ok = true,
                OooEndpoint = endpoint.TrimEnd('/'),
                CoreToken = session.CoreToken,
                Session = session,
            };
        }
        catch (Exception ex)
        {
            EmitFireAndForget("connect.failed", new Dictionary<string, object> { ["reason"] = ex.Message });
            return new ConnectGateResult
            {
                Ok = false,
                Message = $"Could not reach Esi ({appUrl}): {ex.Message}",
            };
        }
    }

    public static void EmitFireAndForget(string eventName, Dictionary<string, object>? props = null)
    {
        if (!IsConfigured) return;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await EmitAsync(eventName, props).ConfigureAwait(false);
            }
            catch
            {
                // analytics must not break modeling
            }
        });
    }

    public static async Task EmitAsync(
        string eventName,
        Dictionary<string, object>? props = null,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)) return;

        using var http = CreateAuthedHttp(appUrl, token);
        var body = new Dictionary<string, object?>
        {
            ["event"] = eventName,
            ["connector"] = "rhino",
        };
        if (props is not null && props.Count > 0)
            body["props"] = props;

        var resp = await http
            .PostAsJsonAsync("api/analytics/events", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    private static HttpClient CreateAuthedHttp(string appUrl, string token)
    {
        var http = new HttpClient { BaseAddress = new Uri(NormalizeBaseUrl(appUrl)! + "/") };
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return http;
    }

    private static string? NormalizeBaseUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        return url.Trim().TrimEnd('/');
    }
}
