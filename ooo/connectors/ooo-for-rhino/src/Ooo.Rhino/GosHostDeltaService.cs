using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Ooo.Rhino;

/// <summary>
/// GOS Mode A (host_delta) for Rhino: geometry pieces into the shared GOS pool.
/// Contract: ooo/docs/gos-host-delta-contract.md
/// Mode B (whole sheet file) remains available via Desk / gos-cli for any CAD.
/// </summary>
public static class GosHostDeltaService
{
    public const string HostTool = "rhino";

    /// <summary>
    /// Shared PUT for presigned piece uploads. S3 URLs carry their signature in the query
    /// string and reject a bearer header, so those go through a client without the Esi token.
    /// </summary>
    static readonly HttpClient BarePutHttp = new() { Timeout = TimeSpan.FromMinutes(10) };

    static Task<HttpResponseMessage> PutPieceAsync(HttpClient esiHttp, string signedUrl, HttpContent content, CancellationToken ct)
        => Ooo.Client.EsiPlatformClient.IsS3SignedUrl(signedUrl)
            ? BarePutHttp.PutAsync(signedUrl, content, ct)
            : esiHttp.PutAsync(signedUrl, content, ct);
    public const string ModeHostDelta = "host_delta";

    static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    /// <summary>
    /// Seal opaque geometry buffers as GOS host_delta pieces against Esi web origin.
    /// Caller supplies vault id + bearer (same account as Desk / gos-cli).
    /// </summary>
    public static async Task<GosHostDeltaSealResult> SealGeometryAsync(
        string esiWebOrigin,
        string bearerToken,
        string vaultId,
        string sheetKey,
        string label,
        IReadOnlyList<byte[]> geometryPieces,
        string? parentMomentId = null,
        string laneKey = "main",
        string? documentKey = null,
        string? baselineMomentId = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(esiWebOrigin))
            return GosHostDeltaSealResult.Fail("esiWebOrigin required");
        if (string.IsNullOrWhiteSpace(bearerToken))
            return GosHostDeltaSealResult.Fail("bearerToken required");
        if (string.IsNullOrWhiteSpace(vaultId))
            return GosHostDeltaSealResult.Fail("vaultId required");
        if (geometryPieces == null || geometryPieces.Count == 0)
            return GosHostDeltaSealResult.Fail("geometryPieces required");

        var origin = esiWebOrigin.TrimEnd('/');
        using var http = new HttpClient { BaseAddress = new Uri(origin + "/") };
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var pieceRefs = new List<object>();
        long uploaded = 0;
        long reused = 0;

        for (var i = 0; i < geometryPieces.Count; i++)
        {
            var bytes = geometryPieces[i] ?? Array.Empty<byte>();
            if (bytes.Length == 0)
                return GosHostDeltaSealResult.Fail($"piece {i} is empty");
            var hash = Sha256Hex(bytes);

            var has = await PostJsonAsync(http, "api/gos/pieces/has", new
            {
                vault_id = vaultId,
                blob_hash = hash,
                byte_size = bytes.Length,
            }, ct).ConfigureAwait(false);

            if (!has.TryGetProperty("exists", out var existsEl) || !existsEl.GetBoolean())
            {
                var pre = await PostJsonAsync(http, "api/gos/pieces/presign", new
                {
                    vault_id = vaultId,
                    blob_hash = hash,
                    byte_size = bytes.Length,
                    mime_type = "application/octet-stream",
                }, ct).ConfigureAwait(false);

                if (!pre.TryGetProperty("exists", out var preExists) || !preExists.GetBoolean())
                {
                    var signedUrl = pre.GetProperty("signedUrl").GetString()
                        ?? throw new InvalidOperationException("presign missing signedUrl");
                    using var putContent = new ByteArrayContent(bytes);
                    putContent.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
                    var putRes = await PutPieceAsync(http, signedUrl, putContent, ct).ConfigureAwait(false);
                    if (!putRes.IsSuccessStatusCode)
                        return GosHostDeltaSealResult.Fail($"upload piece {i} failed ({(int)putRes.StatusCode})");

                    await PostJsonAsync(http, "api/gos/pieces/complete", new
                    {
                        vault_id = vaultId,
                        blob_hash = hash,
                        byte_size = bytes.Length,
                        mime_type = "application/octet-stream",
                    }, ct).ConfigureAwait(false);
                    uploaded += bytes.Length;
                }
                else
                {
                    reused += bytes.Length;
                }
            }
            else
            {
                reused += bytes.Length;
            }

            pieceRefs.Add(new
            {
                index = i,
                blob_hash = hash,
                byte_size = bytes.Length,
                kind = "geometry",
            });
        }

        var sealBody = new Dictionary<string, object?>
        {
            ["vault_id"] = vaultId,
            ["mode"] = ModeHostDelta,
            ["label"] = string.IsNullOrWhiteSpace(label) ? "Rhino host_delta" : label.Trim(),
            ["sheet_key"] = sheetKey,
            ["host_tool"] = HostTool,
            ["document_key"] = string.IsNullOrWhiteSpace(documentKey) ? sheetKey : documentKey,
            ["lane_key"] = string.IsNullOrWhiteSpace(laneKey) ? "main" : laneKey,
            ["pieces"] = pieceRefs,
            ["host_payload"] = new { source = "Ooo.Rhino.GosHostDeltaService" },
        };
        if (!string.IsNullOrWhiteSpace(parentMomentId))
            sealBody["parent_moment_id"] = parentMomentId;
        if (!string.IsNullOrWhiteSpace(baselineMomentId))
            sealBody["baseline_moment_id"] = baselineMomentId;

        var sealedJson = await PostJsonAsync(http, "api/gos/seal", sealBody, ct).ConfigureAwait(false);
        var momentId = sealedJson.TryGetProperty("moment", out var m) && m.TryGetProperty("id", out var id)
            ? id.GetString()
            : null;
        var concurrent = sealedJson.TryGetProperty("concurrent", out var c) && c.GetBoolean();
        var lane = sealedJson.TryGetProperty("moment", out var m2) && m2.TryGetProperty("lane_key", out var lk)
            ? lk.GetString()
            : laneKey;

        return new GosHostDeltaSealResult
        {
            Ok = !string.IsNullOrWhiteSpace(momentId),
            MomentId = momentId,
            Concurrent = concurrent,
            LaneKey = lane,
            UploadedBytes = uploaded,
            ReusedBytes = reused,
            Error = string.IsNullOrWhiteSpace(momentId) ? "Seal response missing moment id" : null,
        };
    }

    /// <summary>
    /// Accept a same-sheet Zip: upload post-merge geometry pieces, then POST /api/gos/zip.
    /// Caller must have applied host ops (preview → accept) into the open document first.
    /// Contract: ooo/docs/gos-zip.md
    /// </summary>
    public static async Task<GosHostDeltaSealResult> ZipAcceptAsync(
        string esiWebOrigin,
        string bearerToken,
        string vaultId,
        string sheetKey,
        string label,
        string oursMomentId,
        string theirsMomentId,
        IReadOnlyList<byte[]> geometryPieces,
        IReadOnlyList<object>? ops = null,
        string? fromLaneKey = null,
        string intoLaneKey = "main",
        string? documentKey = null,
        string? baselineMomentId = null,
        object? hostPayloadExtra = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(esiWebOrigin))
            return GosHostDeltaSealResult.Fail("esiWebOrigin required");
        if (string.IsNullOrWhiteSpace(bearerToken))
            return GosHostDeltaSealResult.Fail("bearerToken required");
        if (string.IsNullOrWhiteSpace(vaultId))
            return GosHostDeltaSealResult.Fail("vaultId required");
        if (string.IsNullOrWhiteSpace(oursMomentId) || string.IsNullOrWhiteSpace(theirsMomentId))
            return GosHostDeltaSealResult.Fail("oursMomentId and theirsMomentId required");
        if (geometryPieces == null || geometryPieces.Count == 0)
            return GosHostDeltaSealResult.Fail("geometryPieces required (post-merge)");

        var origin = esiWebOrigin.TrimEnd('/');
        using var http = new HttpClient { BaseAddress = new Uri(origin + "/") };
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var pieceRefs = new List<object>();
        long uploaded = 0;
        long reused = 0;

        for (var i = 0; i < geometryPieces.Count; i++)
        {
            var bytes = geometryPieces[i] ?? Array.Empty<byte>();
            if (bytes.Length == 0)
                return GosHostDeltaSealResult.Fail($"piece {i} is empty");
            var hash = Sha256Hex(bytes);

            var has = await PostJsonAsync(http, "api/gos/pieces/has", new
            {
                vault_id = vaultId,
                blob_hash = hash,
                byte_size = bytes.Length,
            }, ct).ConfigureAwait(false);

            if (!has.TryGetProperty("exists", out var existsEl) || !existsEl.GetBoolean())
            {
                var pre = await PostJsonAsync(http, "api/gos/pieces/presign", new
                {
                    vault_id = vaultId,
                    blob_hash = hash,
                    byte_size = bytes.Length,
                    mime_type = "application/octet-stream",
                }, ct).ConfigureAwait(false);

                if (!pre.TryGetProperty("exists", out var preExists) || !preExists.GetBoolean())
                {
                    var signedUrl = pre.GetProperty("signedUrl").GetString()
                        ?? throw new InvalidOperationException("presign missing signedUrl");
                    using var putContent = new ByteArrayContent(bytes);
                    putContent.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
                    var putRes = await PutPieceAsync(http, signedUrl, putContent, ct).ConfigureAwait(false);
                    if (!putRes.IsSuccessStatusCode)
                        return GosHostDeltaSealResult.Fail($"upload piece {i} failed ({(int)putRes.StatusCode})");

                    await PostJsonAsync(http, "api/gos/pieces/complete", new
                    {
                        vault_id = vaultId,
                        blob_hash = hash,
                        byte_size = bytes.Length,
                        mime_type = "application/octet-stream",
                    }, ct).ConfigureAwait(false);
                    uploaded += bytes.Length;
                }
                else
                {
                    reused += bytes.Length;
                }
            }
            else
            {
                reused += bytes.Length;
            }

            pieceRefs.Add(new
            {
                index = i,
                blob_hash = hash,
                byte_size = bytes.Length,
                kind = "geometry",
            });
        }

        var zipBody = new Dictionary<string, object?>
        {
            ["vault_id"] = vaultId,
            ["mode"] = ModeHostDelta,
            ["label"] = string.IsNullOrWhiteSpace(label) ? "Rhino Zip" : label.Trim(),
            ["sheet_key"] = sheetKey,
            ["host_tool"] = HostTool,
            ["document_key"] = string.IsNullOrWhiteSpace(documentKey) ? sheetKey : documentKey,
            ["ours_moment_id"] = oursMomentId,
            ["theirs_moment_id"] = theirsMomentId,
            ["into_lane_key"] = string.IsNullOrWhiteSpace(intoLaneKey) ? "main" : intoLaneKey,
            ["pieces"] = pieceRefs,
            ["ops"] = ops ?? Array.Empty<object>(),
            ["host_payload"] = hostPayloadExtra ?? new { source = "Ooo.Rhino.GosHostDeltaService.ZipAccept" },
        };
        if (!string.IsNullOrWhiteSpace(fromLaneKey))
            zipBody["from_lane_key"] = fromLaneKey;
        if (!string.IsNullOrWhiteSpace(baselineMomentId))
            zipBody["baseline_moment_id"] = baselineMomentId;

        try
        {
            var sealedJson = await PostJsonAsync(http, "api/gos/zip", zipBody, ct).ConfigureAwait(false);
            var momentId = sealedJson.TryGetProperty("moment", out var m) && m.TryGetProperty("id", out var id)
                ? id.GetString()
                : null;
            var concurrent = sealedJson.TryGetProperty("concurrent", out var c) && c.GetBoolean();
            var lane = sealedJson.TryGetProperty("moment", out var m2) && m2.TryGetProperty("lane_key", out var lk)
                ? lk.GetString()
                : intoLaneKey;

            return new GosHostDeltaSealResult
            {
                Ok = !string.IsNullOrWhiteSpace(momentId),
                MomentId = momentId,
                Concurrent = concurrent,
                LaneKey = lane,
                UploadedBytes = uploaded,
                ReusedBytes = reused,
                Error = string.IsNullOrWhiteSpace(momentId) ? "Zip response missing moment id" : null,
            };
        }
        catch (InvalidOperationException ex) when (ex.Message.IndexOf("409", StringComparison.Ordinal) >= 0)
        {
            return GosHostDeltaSealResult.Fail(
                "ZIP_STALE_OURS: Land into-lane tip, re-apply Zip preview, then Accept again. " + ex.Message);
        }
    }

    /// <summary>
    /// Fetch host_delta piece URLs for Land. Host must apply bytes into the open doc.
    /// </summary>
    public static async Task<GosHostDeltaLandPlan?> MaterializeAsync(
        string esiWebOrigin,
        string bearerToken,
        string vaultId,
        string momentId,
        CancellationToken ct = default)
    {
        var origin = esiWebOrigin.TrimEnd('/');
        using var http = new HttpClient { BaseAddress = new Uri(origin + "/") };
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);

        var json = await PostJsonAsync(http, "api/gos/materialize", new
        {
            vault_id = vaultId,
            moment_id = momentId,
        }, ct).ConfigureAwait(false);

        if (!json.TryGetProperty("assemble", out var assemble) ||
            assemble.GetString() != "host_apply_pieces")
        {
            return null;
        }

        var chunks = new List<GosHostDeltaChunk>();
        if (json.TryGetProperty("chunks", out var arr) && arr.ValueKind == JsonValueKind.Array)
        {
            foreach (var el in arr.EnumerateArray())
            {
                chunks.Add(new GosHostDeltaChunk(
                    el.GetProperty("index").GetInt32(),
                    el.GetProperty("blob_hash").GetString() ?? "",
                    el.GetProperty("byte_size").GetInt64(),
                    el.GetProperty("signed_url").GetString() ?? ""
                ));
            }
        }

        return new GosHostDeltaLandPlan(momentId, chunks);
    }

    static async Task<JsonElement> PostJsonAsync(
        HttpClient http,
        string path,
        object body,
        CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(body, JsonOpts);
        using var content = new StringContent(payload, Encoding.UTF8, "application/json");
        var resp = await http.PostAsync(path, content, ct).ConfigureAwait(false);
        var text = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
            throw new InvalidOperationException($"GOS {path} failed ({(int)resp.StatusCode}): {text}");
        using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(text) ? "{}" : text);
        return doc.RootElement.Clone();
    }

    static string Sha256Hex(byte[] bytes)
    {
        using var sha = SHA256.Create();
        var hash = sha.ComputeHash(bytes);
        var sb = new StringBuilder(hash.Length * 2);
        foreach (var b in hash)
            sb.Append(b.ToString("x2"));
        return sb.ToString();
    }
}

public sealed class GosHostDeltaSealResult
{
    public bool Ok { get; set; }
    public string? MomentId { get; set; }
    public bool Concurrent { get; set; }
    public string? LaneKey { get; set; }
    public long UploadedBytes { get; set; }
    public long ReusedBytes { get; set; }
    public string? Error { get; set; }

    public static GosHostDeltaSealResult Fail(string error) =>
        new GosHostDeltaSealResult { Ok = false, Error = error };
}

public sealed class GosHostDeltaChunk
{
    public GosHostDeltaChunk(int index, string blobHash, long byteSize, string signedUrl)
    {
        Index = index;
        BlobHash = blobHash;
        ByteSize = byteSize;
        SignedUrl = signedUrl;
    }

    public int Index { get; }
    public string BlobHash { get; }
    public long ByteSize { get; }
    public string SignedUrl { get; }
}

public sealed class GosHostDeltaLandPlan
{
    public GosHostDeltaLandPlan(string momentId, IReadOnlyList<GosHostDeltaChunk> chunks)
    {
        MomentId = momentId;
        Chunks = chunks;
    }

    public string MomentId { get; }
    public IReadOnlyList<GosHostDeltaChunk> Chunks { get; }
}
