   using System;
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
        _http = http ?? new HttpClient { BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/") };
        if (_http.BaseAddress is null)
            _http.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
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

    public async Task<bool> HealthAsync(CancellationToken ct = default)
    {
        var resp = await _http.GetAsync("health", ct).ConfigureAwait(false);
        return resp.IsSuccessStatusCode;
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
        var resp = await _http
            .PostAsJsonAsync($"v1/projects/{projectId}/records", record, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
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
        resp.EnsureSuccessStatusCode();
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

    public void Dispose()
    {
        if (_ownsHttp)
            _http.Dispose();
    }
}
