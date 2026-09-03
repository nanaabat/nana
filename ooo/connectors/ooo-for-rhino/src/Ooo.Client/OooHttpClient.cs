using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Ooo.Client;

/// <summary>Thin REST client for OOO Core (MVP 0 / 1A).</summary>
public sealed class OooHttpClient : IDisposable
{
    private readonly HttpClient _http;
    private readonly bool _ownsHttp;
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    public OooHttpClient(string baseUrl, HttpClient? http = null, string? bearerToken = null)
    {
        if (string.IsNullOrWhiteSpace(baseUrl))
            throw new ArgumentException("baseUrl required", nameof(baseUrl));
        _ownsHttp = http is null;
        _http = http ?? new HttpClient(new OooRequestMetaHandler())
        {
            BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/"),
            // Default HttpClient timeout is 100s - Connect felt like "a minute". Fail sooner.
            Timeout = TimeSpan.FromSeconds(30),
        };
        if (_http.BaseAddress is null)
            _http.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
        if (_http.Timeout > TimeSpan.FromSeconds(30))
            _http.Timeout = TimeSpan.FromSeconds(30);
        if (!string.IsNullOrWhiteSpace(bearerToken))
            _http.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", bearerToken);
    }

    /// <summary>Replace Core base URL (e.g. after Esi session resolves hosted endpoint).</summary>
    public void SetBaseAddress(string baseUrl)
    {
        _http.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
    }

    /// <summary>Attach or refresh the hosted Core bearer token (null clears it).</summary>
    public void SetBearerToken(string? token)
    {
        _http.DefaultRequestHeaders.Authorization = string.IsNullOrWhiteSpace(token)
            ? null
            : new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
    }

    public Uri BaseAddress => _http.BaseAddress!;

    /// <summary>Current Bearer token if set (for WebSocket Authorization header).</summary>
    public string? BearerToken => _http.DefaultRequestHeaders.Authorization?.Parameter;

    private static void EnsureOk(HttpResponseMessage resp, string operation)
    {
        if (resp.IsSuccessStatusCode) return;
        var path = resp.RequestMessage?.RequestUri?.PathAndQuery;
        var where = string.IsNullOrEmpty(path) ? operation : $"{operation} ({path})";
        throw new HttpRequestException(
            $"Response status code does not indicate success: {(int)resp.StatusCode} ({resp.ReasonPhrase}) for {where}.");
    }

    public async Task<bool> HealthAsync(CancellationToken ct = default)
    {
        using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
        linked.CancelAfter(TimeSpan.FromSeconds(2));
        try
        {
            var resp = await _http.GetAsync("health", linked.Token).ConfigureAwait(false);
            return resp.IsSuccessStatusCode;
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return false;
        }
    }

    private static DateTime? _lastHealthOkUtc;

    /// <summary>True when /health succeeded recently (plugin pre-warm or prior Connect).</summary>
    public bool IsRecentlyAwake(TimeSpan window) =>
        _lastHealthOkUtc.HasValue
        && DateTime.UtcNow - _lastHealthOkUtc.Value <= window;

    /// <summary>
    /// Keep pinging /health until Core answers or <paramref name="budget"/> elapses.
    /// Covers Render cold wake without leaving OooConnect blocked on the 100s HttpClient default.
    /// </summary>
    public async Task<bool> WakeAsync(TimeSpan budget, CancellationToken ct = default)
    {
        if (budget <= TimeSpan.Zero) budget = TimeSpan.FromSeconds(45);
        var deadline = DateTime.UtcNow + budget;
        while (DateTime.UtcNow < deadline)
        {
            ct.ThrowIfCancellationRequested();
            var left = deadline - DateTime.UtcNow;
            if (left <= TimeSpan.Zero) break;
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
            linked.CancelAfter(left > TimeSpan.FromSeconds(8) ? TimeSpan.FromSeconds(8) : left);
            try
            {
                var resp = await _http.GetAsync("health", linked.Token).ConfigureAwait(false);
                if (resp.IsSuccessStatusCode)
                {
                    _lastHealthOkUtc = DateTime.UtcNow;
                    return true;
                }
            }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested)
            {
                // slice timed out - retry until budget
            }
            catch
            {
                // connection refused / reset while waking
            }

            try
            {
                await Task.Delay(500, ct).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                return false;
            }
        }
        return false;
    }

    public async Task<CreateProjectResponse> CreateProjectAsync(
        string name,
        string? projectId = null,
        CancellationToken ct = default)
    {
        var body = new CreateProjectRequest { Name = name, ProjectId = projectId };
        var resp = await _http
            .PostAsJsonAsync("v1/projects", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<CreateProjectResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<SubmitRecordResponse> SubmitRecordAsync(
        string projectId,
        JsonElement record,
        CancellationToken ct = default)
    {
        HttpResponseMessage? last = null;
        for (var attempt = 0; attempt < 3; attempt++)
        {
            last?.Dispose();
            last = await _http
                .PostAsJsonAsync($"v1/projects/{projectId}/records", record, JsonOptions, ct)
                .ConfigureAwait(false);
            if ((int)last.StatusCode != 429 || attempt == 2)
                break;
            var delay = TimeSpan.FromSeconds(1);
            if (last.Headers.RetryAfter?.Delta is { } retryDelta && retryDelta > TimeSpan.Zero)
                delay = retryDelta > TimeSpan.FromSeconds(8) ? TimeSpan.FromSeconds(8) : retryDelta;
            await Task.Delay(delay, ct).ConfigureAwait(false);
        }
        using var resp = last!;
        EnsureOk(resp, $"POST v1/projects/{projectId}/records");
        return (await resp.Content.ReadFromJsonAsync<SubmitRecordResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<GetProjectResponse> GetProjectAsync(string projectId, CancellationToken ct = default)
    {
        var result = await TryGetProjectAsync(projectId, ct).ConfigureAwait(false);
        if (result.Project is not null) return result.Project;
        throw new HttpRequestException(
            $"GET v1/projects/{projectId} failed: {(int?)result.StatusCode} {result.StatusCode}");
    }

    /// <summary>
    /// Soft get — callers must not treat auth/network failures as "missing project"
    /// (that used to create an empty vault and look like wiped history).
    /// </summary>
    public async Task<TryGetProjectResult> TryGetProjectAsync(
        string projectId,
        CancellationToken ct = default)
    {
        try
        {
            var resp = await _http.GetAsync($"v1/projects/{projectId}", ct).ConfigureAwait(false);
            if (!resp.IsSuccessStatusCode)
            {
                return new TryGetProjectResult
                {
                    StatusCode = resp.StatusCode,
                    NotFound = resp.StatusCode == System.Net.HttpStatusCode.NotFound,
                    Unauthorized = resp.StatusCode == System.Net.HttpStatusCode.Unauthorized
                        || resp.StatusCode == System.Net.HttpStatusCode.Forbidden,
                };
            }

            var project = await resp.Content.ReadFromJsonAsync<GetProjectResponse>(JsonOptions, ct)
                .ConfigureAwait(false);
            return new TryGetProjectResult
            {
                StatusCode = resp.StatusCode,
                Project = project,
            };
        }
        catch (Exception ex)
        {
            return new TryGetProjectResult { TransportError = ex.Message };
        }
    }

    public sealed class TryGetProjectResult
    {
        public GetProjectResponse? Project { get; set; }
        public System.Net.HttpStatusCode? StatusCode { get; set; }
        public bool NotFound { get; set; }
        public bool Unauthorized { get; set; }
        public string? TransportError { get; set; }
    }

    public async Task<HistoryResponse> GetHistoryAsync(
        string projectId,
        string timeline = "tl_main",
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync($"v1/projects/{projectId}/history?timeline={Uri.EscapeDataString(timeline)}", ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<HistoryResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public sealed class MarkerDto
    {
        [System.Text.Json.Serialization.JsonPropertyName("id")]
        public string Id { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("record_id")]
        public string RecordId { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("name")]
        public string Name { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("pin")]
        public bool Pin { get; set; }
    }

    /// <summary>Echo Seal pin: Core create_marker / markers.json upsert.</summary>
    public async Task<MarkerDto?> CreateMarkerAsync(
        string projectId,
        string recordId,
        string name,
        string? timelineId = null,
        string? description = null,
        bool pin = true,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["record_id"] = recordId,
            ["name"] = name,
            ["timeline_id"] = timelineId,
            ["description"] = description,
            ["pin"] = pin,
            ["kind"] = "echo_seal",
        };
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/markers", body, JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return null;
        return await resp.Content.ReadFromJsonAsync<MarkerDto>(JsonOptions, ct)
            .ConfigureAwait(false);
    }

    public async Task<PullConfigurationResponse> PullConfigurationAsync(
        string projectId,
        string at,
        string targetTool = "rhino",
        string timeline = "tl_main",
        CancellationToken ct = default)
    {
        var uri =
            $"v1/projects/{projectId}/pull-configuration?at={Uri.EscapeDataString(at)}&target_tool={Uri.EscapeDataString(targetTool)}&timeline={Uri.EscapeDataString(timeline)}";
        var resp = await _http.GetAsync(uri, ct).ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<PullConfigurationResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<ResolveNodeResponse> ResolveNodeAsync(
        string projectId,
        string nativeRef,
        bool mint = true,
        CancellationToken ct = default)
    {
        var body = new ResolveNodeRequest { NativeRef = nativeRef, Mint = mint };
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/nodes/resolve", body, JsonOptions, ct)
            .ConfigureAwait(false);
        EnsureOk(resp, $"POST v1/projects/{projectId}/nodes/resolve");
        return (await resp.Content.ReadFromJsonAsync<ResolveNodeResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<JsonElement> GetRecordAsync(
        string projectId,
        string recordId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync($"v1/projects/{projectId}/records/{Uri.EscapeDataString(recordId)}", ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        using (var stream = await resp.Content.ReadAsStreamAsync().ConfigureAwait(false))
        using (var doc = await JsonDocument.ParseAsync(stream).ConfigureAwait(false))
            return doc.RootElement.Clone();
    }

    public JsonElement GetRecord(string projectId, string recordId) =>
        GetRecordAsync(projectId, recordId).GetAwaiter().GetResult();

    /// <summary>Content-address bytes the OOO way: sha256:&lt;hex&gt; plus its pool path shard.</summary>
    public static (string ContentHash, string PoolPath) PoolAddress(byte[] bytes)
    {
        using var sha = System.Security.Cryptography.SHA256.Create();
        var hex = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
        var contentHash = $"sha256:{hex}";
        var poolPath = $"sha256/{hex.Substring(0, 2)}/{hex.Substring(2)}";
        return (contentHash, poolPath);
    }

    public static string PoolPathFor(string contentHash)
    {
        var hex = contentHash.StartsWith("sha256:", StringComparison.Ordinal)
            ? contentHash.Substring("sha256:".Length)
            : contentHash;
        return $"sha256/{hex.Substring(0, 2)}/{hex.Substring(2)}";
    }

    public async Task<bool> PoolHasAsync(string projectId, string contentHash, CancellationToken ct = default)
    {
        var req = new HttpRequestMessage(HttpMethod.Head,
            $"v1/projects/{projectId}/pool/{PoolPathFor(contentHash)}");
        var resp = await _http.SendAsync(req, ct).ConfigureAwait(false);
        return resp.IsSuccessStatusCode;
    }

    /// <summary>
    /// Optional local mirror for pool bytes (set by Rhino host). Survives hosted Core wipes.
    /// </summary>
    public static Action<string, string, byte[]>? LocalPoolPut { get; set; }
    public static Func<string, string, byte[]?>? LocalPoolGet { get; set; }

    /// <summary>Upload bytes to the geometry pool; returns the content hash. Skips if already present.</summary>
    public async Task<string> PoolPutAsync(string projectId, byte[] bytes, CancellationToken ct = default)
    {
        var (contentHash, poolPath) = PoolAddress(bytes);
        try { LocalPoolPut?.Invoke(projectId, contentHash, bytes); } catch { /* best-effort */ }

        if (await PoolHasAsync(projectId, contentHash, ct).ConfigureAwait(false))
            return contentHash;

        var body = new PoolPutRequest
        {
            ContentHash = contentHash,
            BytesBase64 = Convert.ToBase64String(bytes),
        };
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/pool/{poolPath}", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return contentHash;
    }

    /// <summary>
    /// Pool upload that never fails the caller: keeps the local mirror hash when Core is down or 404s.
    /// </summary>
    public async Task<string> PoolPutBestEffortAsync(
        string projectId,
        byte[] bytes,
        CancellationToken ct = default)
    {
        var (contentHash, _) = PoolAddress(bytes);
        try
        {
            return await PoolPutAsync(projectId, bytes, ct).ConfigureAwait(false);
        }
        catch
        {
            try { LocalPoolPut?.Invoke(projectId, contentHash, bytes); } catch { /* best-effort */ }
            return contentHash;
        }
    }

    public async Task<byte[]> PoolGetAsync(string projectId, string contentHash, CancellationToken ct = default)
    {
        try
        {
            var resp = await _http
                .GetAsync($"v1/projects/{projectId}/pool/{PoolPathFor(contentHash)}", ct)
                .ConfigureAwait(false);
            if (resp.IsSuccessStatusCode)
            {
                var bytes = await resp.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                try { LocalPoolPut?.Invoke(projectId, contentHash, bytes); } catch { /* best-effort */ }
                return bytes;
            }
        }
        catch
        {
            // fall through to local mirror
        }

        var local = LocalPoolGet?.Invoke(projectId, contentHash);
        if (local is { Length: > 0 })
            return local;

        throw new HttpRequestException(
            $"Geometry pool blob missing for {contentHash} (Core and local mirror).");
    }

    public async Task<MistPresenceResponse> PostPresenceAsync(
        string projectId,
        string displayName,
        string documentId,
        string timelineId,
        string status,
        MistTipPatch? tip = null,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["display_name"] = displayName,
            ["document_id"] = documentId,
            ["timeline_id"] = timelineId,
            ["status"] = status,
            ["tip"] = tip,
        };
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/presence", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistPresenceResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistPresenceResponse> GetPresenceAsync(
        string projectId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync($"v1/projects/{projectId}/presence", ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistPresenceResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveSession> CreateLiveAsync(
        string projectId,
        string documentId,
        bool asMutator = true,
        bool force = false,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["as_mutator"] = asMutator,
            ["force"] = force,
        };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            throw new HttpRequestException(
                $"Live create failed ({(int)resp.StatusCode}): {errBody}");
        }
        return (await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    /// <summary>Open live session for a document, or null when none (404).</summary>
    public async Task<MistLiveSession?> GetOpenLiveAsync(
        string projectId,
        string documentId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live",
                ct)
            .ConfigureAwait(false);
        if (resp.StatusCode == System.Net.HttpStatusCode.NotFound
            || resp.StatusCode == System.Net.HttpStatusCode.Gone)
            return null;
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            throw new HttpRequestException(
                $"Live get failed ({(int)resp.StatusCode}): {errBody}");
        }
        return await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false);
    }

    public async Task<MistLiveSession> JoinLiveAsync(
        string projectId,
        string documentId,
        string sessionId,
        string seat = "mutator",
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["seat"] = seat };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/join",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            throw new HttpRequestException(
                $"Live join failed ({(int)resp.StatusCode}): {errBody}");
        }
        return (await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveSession> HeartbeatLiveAsync(
        string projectId,
        string documentId,
        string sessionId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/heartbeat",
                new Dictionary<string, object?>(),
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveSession> LeaveLiveAsync(
        string projectId,
        string documentId,
        string sessionId,
        bool endSession = false,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["end_session"] = endSession };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/leave",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveSession> CheckpointLiveAsync(
        string projectId,
        string documentId,
        string sessionId,
        string recordId,
        string timelineId,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["record_id"] = recordId,
            ["timeline_id"] = timelineId,
        };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/checkpoint",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistLiveSession>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveOpsResponse> PostLiveOpsAsync(
        string projectId,
        string documentId,
        string sessionId,
        MistOpDto[] ops,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["ops"] = ops };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/ops",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistLiveOpsResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistLiveOpsResponse> GetLiveOpsAsync(
        string projectId,
        string documentId,
        string sessionId,
        long since = 0,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(documentId)}/live/{sessionId}/ops?since={since}",
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistLiveOpsResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    /// <summary>Use POST body for composition put (netstandard client).</summary>
    public async Task<MistCompositionDto> PutCompositionAsync(
        string projectId,
        string shellDocumentId,
        MistCompositionLinkDto[] links,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["links"] = links };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(shellDocumentId)}/composition",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistCompositionDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<MistCompositionDto> GetCompositionAsync(
        string projectId,
        string shellDocumentId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync(
                $"v1/projects/{projectId}/documents/{Uri.EscapeDataString(shellDocumentId)}/composition",
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<MistCompositionDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<TraceStackDto> GetTraceStackAsync(
        string projectId,
        string workingSheetId,
        CancellationToken ct = default)
    {
        var resp = await _http
            .GetAsync(
                $"v1/projects/{projectId}/sheets/{Uri.EscapeDataString(workingSheetId)}/trace-stack",
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TraceStackDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<TraceStackDto> PutTraceStackAsync(
        string projectId,
        string workingSheetId,
        int focusIndex,
        TracePageDto[] pages,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["focus_index"] = focusIndex,
            ["pages"] = pages,
        };
        var resp = await _http
            .PutAsJsonAsync(
                $"v1/projects/{projectId}/sheets/{Uri.EscapeDataString(workingSheetId)}/trace-stack",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TraceStackDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<TraceStackDto> TracePushAsync(
        string projectId,
        string workingSheetId,
        string? label = null,
        TraceLookingSourceDto? source = null,
        float? opacity = null,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>();
        if (!string.IsNullOrWhiteSpace(label)) body["label"] = label;
        if (source != null) body["source"] = source;
        if (opacity.HasValue) body["opacity"] = opacity.Value;
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/sheets/{Uri.EscapeDataString(workingSheetId)}/trace-stack/push",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TraceStackDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<TraceStackDto> TraceFlipAsync(
        string projectId,
        string workingSheetId,
        int delta = -1,
        int? focusIndex = null,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["delta"] = delta };
        if (focusIndex.HasValue) body["focus_index"] = focusIndex.Value;
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/sheets/{Uri.EscapeDataString(workingSheetId)}/trace-stack/flip",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TraceStackDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<TraceStackDto> TraceCarryForwardAsync(
        string projectId,
        string workingSheetId,
        string fromPageId,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?> { ["from_page_id"] = fromPageId };
        var resp = await _http
            .PostAsJsonAsync(
                $"v1/projects/{projectId}/sheets/{Uri.EscapeDataString(workingSheetId)}/trace-stack/carry-forward",
                body,
                JsonOptions,
                ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TraceStackDto>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    /// <summary>Broadcast main tip (no mesh) after promote/marriage.</summary>
    public async Task PostVaultTipAsync(
        string projectId,
        string timelineId,
        string headRecordId,
        string? label = null,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["timeline_id"] = timelineId,
            ["head_record_id"] = headRecordId,
            ["label"] = label,
        };
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/vault-tip", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    public async Task<SyncPushResponse> SyncPushAsync(
        string projectId,
        SyncPushRequest body,
        CancellationToken ct = default)
    {
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/sync/push", body, JsonOptions, ct)
            .ConfigureAwait(false);
        EnsureOk(resp, $"POST v1/projects/{projectId}/sync/push");
        return (await resp.Content.ReadFromJsonAsync<SyncPushResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public async Task<SyncPullResponse> SyncPullAsync(
        string projectId,
        SyncPullRequest body,
        CancellationToken ct = default)
    {
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/sync/pull", body, JsonOptions, ct)
            .ConfigureAwait(false);
        EnsureOk(resp, $"POST v1/projects/{projectId}/sync/pull");
        return (await resp.Content.ReadFromJsonAsync<SyncPullResponse>(JsonOptions, ct)
            .ConfigureAwait(false))!;
    }

    public void Dispose()
    {
        if (_ownsHttp)
            _http.Dispose();
    }
}

/// <summary>Stripe/Google-style per-call correlation. Hosted Core echoes X-Request-Id.</summary>
internal sealed class OooRequestMetaHandler : DelegatingHandler
{
    public OooRequestMetaHandler()
        : base(new HttpClientHandler())
    {
    }

    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        if (!request.Headers.Contains("X-Request-Id"))
            request.Headers.TryAddWithoutValidation("X-Request-Id", Guid.NewGuid().ToString("D"));
        return base.SendAsync(request, cancellationToken);
    }
}
