using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Host model preset (Echo / ORWD / Mist / combo / All) from Esi session.
/// Selection drives which Rhino features are live; All carries usage caps.
/// Account preference is server-side; ~/.esi/host-model.json mirrors for Desk on this PC.
/// </summary>
public static class HostModelSelection
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
    };

    private static string? _activeModelId;
    private static OooCapabilitiesDto _caps = OooCapabilitiesDto.AllOff;
    private static IReadOnlyList<OooHostModelDto> _models = Array.Empty<OooHostModelDto>();
    private static OooModelUsageLimitDto? _usageLimit;

    /// <summary>
    /// CAD just chose this model; keep it until account PUT acks.
    /// No TTL: expiring used to snap Solo Echo back to default Echo+ORWD Pair.
    /// SoftPoll retries the PUT until the server matches.
    /// </summary>
    private static string? _pendingAccountModelId;

    public static string ActiveModelId => _activeModelId ?? "echo";

    public static OooCapabilitiesDto Capabilities => _caps;

    public static IReadOnlyList<OooHostModelDto> Models => _models;

    public static OooModelUsageLimitDto? UsageLimit => _usageLimit;

    /// <summary>True while a local dropdown/command selection awaits account persistence.</summary>
    public static bool HasPendingAccountSync =>
        !string.IsNullOrWhiteSpace(_pendingAccountModelId);

    public static string? PendingAccountModelId =>
        HasPendingAccountSync ? _pendingAccountModelId : null;

    public static string PreferenceFilePath() =>
        Path.Combine(EsiPlatformClient.ConfigDir(), "host-model.json");

    /// <summary>
    /// Apply session host_models. Prefer server <c>active_host_model_id</c> (account pref),
    /// then local mirror, then default. Writes local file when the active id changes.
    /// Honors an in-flight CAD selection so Solo Echo is not stomped by Pair default.
    /// </summary>
    public static void ApplyFromSession(EsiPlatformClient.OooSessionResponse session)
    {
        _models = session.HostModels ?? Array.Empty<OooHostModelDto>();

        // Keep the model the user just picked in Rhino until the account PUT catches up.
        if (HasPendingAccountSync)
        {
            var pending = FindEntitled(_pendingAccountModelId)
                // Keep pending even if a flaky local-products header briefly de-entitled it.
                ?? _models.FirstOrDefault(m =>
                    string.Equals(m.Id, _pendingAccountModelId, StringComparison.OrdinalIgnoreCase));
            if (pending is not null)
            {
                if (pending.Entitled
                    && string.Equals(session.ActiveHostModelId, pending.Id, StringComparison.OrdinalIgnoreCase))
                    ClearPendingAccountSync();
                SetActive(pending);
                EnsureLocalPreference(pending.Id);
                return;
            }

            // Unknown id only — do not clear just because entitle checks flickered.
        }

        // Account SoT when nothing is pending. Pending (above) blocks Pair default
        // until PUT acks Solo Echo / whatever the user just picked in Rhino.
        var preferred = session.ActiveHostModelId
            ?? ReadLocalPreference()
            ?? session.DefaultHostModelId;
        if (string.IsNullOrWhiteSpace(preferred))
            preferred = session.DefaultHostModelId ?? "echo";

        var model = FindEntitled(preferred);
        if (model is null)
            model = FindEntitled(session.ActiveHostModelId);
        if (model is null)
            model = _models.FirstOrDefault(m => m.Entitled);
        if (model is null)
        {
            // Offline / legacy: map setup files to capabilities.
            _activeModelId = preferred ?? "echo";
            _caps = LegacyCapabilitiesFromSetup();
            _usageLimit = null;
            return;
        }

        var changed = !string.Equals(_activeModelId, model.Id, StringComparison.OrdinalIgnoreCase);
        SetActive(model);
        // Keep CAD local mirror aligned with account preference.
        if (changed || ReadLocalPreference() is null
            || !string.Equals(ReadLocalPreference(), model.Id, StringComparison.OrdinalIgnoreCase))
            WriteLocalPreference(model.Id);
    }

    public static bool TrySelect(string modelId, out string message)
    {
        var model = _models.FirstOrDefault(m =>
            string.Equals(m.Id, modelId, StringComparison.OrdinalIgnoreCase));
        if (model is null)
        {
            message = $"Unknown host model '{modelId}'. Run Connect so Esi session loads host_models.";
            return false;
        }
        if (!model.Entitled)
        {
            message = $"Model '{model.Label}' is not entitled on this account.";
            return false;
        }

        SetActive(model);
        MarkPendingAccountSync(model.Id);
        WriteLocalPreference(model.Id);
        EsiPlatformClient.PutHostModelFireAndForget(model.Id);
        message = $"Host model: {model.Label} ({model.Id})";
        return true;
    }

    public static void MarkAccountSyncAcked(string modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId)) return;
        if (string.Equals(_pendingAccountModelId, modelId, StringComparison.OrdinalIgnoreCase))
            ClearPendingAccountSync();
    }

    public static void ClearPendingAccountSync()
    {
        _pendingAccountModelId = null;
    }

    private static void MarkPendingAccountSync(string modelId)
    {
        _pendingAccountModelId = modelId;
    }

    private static OooHostModelDto? FindEntitled(string? modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId)) return null;
        return _models.FirstOrDefault(m =>
            string.Equals(m.Id, modelId, StringComparison.OrdinalIgnoreCase) && m.Entitled);
    }

    private static void EnsureLocalPreference(string modelId)
    {
        if (!string.Equals(ReadLocalPreference(), modelId, StringComparison.OrdinalIgnoreCase))
            WriteLocalPreference(modelId);
    }

    /// <summary>
    /// Apply an entitled model from a local mirror (Desk file watch) without PUT.
    /// Account write already happened on the other surface.
    /// </summary>
    public static bool TrySelectLocalOnly(string modelId, out string message)
    {
        var model = _models.FirstOrDefault(m =>
            string.Equals(m.Id, modelId, StringComparison.OrdinalIgnoreCase));
        if (model is null)
        {
            message = $"Unknown host model '{modelId}'.";
            return false;
        }
        if (!model.Entitled)
        {
            message = $"Model '{model.Label}' is not entitled on this account.";
            return false;
        }

        SetActive(model);
        // Keep file as-is (Desk or peer already wrote it).
        message = $"Host model: {model.Label} ({model.Id})";
        return true;
    }

    /// <summary>Local disk preference shared with Esi Desk (~/.esi/host-model.json).</summary>
    public static string? PeekLocalPreference() => ReadLocalPreference();

    /// <summary>Active id for API headers (in-memory first, then local file).</summary>
    public static string? PreferredHeaderModelId() =>
        _activeModelId ?? ReadLocalPreference();

    private static void SetActive(OooHostModelDto model)
    {
        _activeModelId = model.Id;
        _caps = model.Capabilities ?? OooCapabilitiesDto.AllOff;
        _usageLimit = model.UsageLimit;
    }

    private static OooCapabilitiesDto LegacyCapabilitiesFromSetup()
    {
        var echo = EsiPlatformClient.IsConfigured;
        var orwd = EsiPlatformClient.IsOrwdConfigured;
        var mist = EsiPlatformClient.IsMistConfigured;
        return new OooCapabilitiesDto
        {
            EchoCapture = echo,
            EchoChronicle = echo,
            OrwdExplore = orwd,
            OrwdSuggest = orwd,
            OrwdBrief = orwd,
            MistCollab = mist,
            InumMultihost = false,
            TraceOverlay = EsiPlatformClient.IsTraceConfigured,
        };
    }

    private static string? ReadLocalPreference()
    {
        try
        {
            var path = PreferenceFilePath();
            if (!File.Exists(path)) return null;
            var pref = JsonSerializer.Deserialize<HostModelPreference>(File.ReadAllText(path), JsonOptions);
            return string.IsNullOrWhiteSpace(pref?.ModelId) ? null : pref!.ModelId.Trim();
        }
        catch
        {
            return null;
        }
    }

    private static void WriteLocalPreference(string modelId)
    {
        try
        {
            Directory.CreateDirectory(EsiPlatformClient.ConfigDir());
            var json = JsonSerializer.Serialize(new HostModelPreference { ModelId = modelId }, JsonOptions);
            File.WriteAllText(PreferenceFilePath(), json);
        }
        catch
        {
            // best-effort
        }
    }

    private sealed class HostModelPreference
    {
        public string? ModelId { get; set; }
    }
}

public sealed class OooCapabilitiesDto
{
    public static OooCapabilitiesDto AllOff { get; } = new();

    [JsonPropertyName("echo_capture")]
    public bool EchoCapture { get; set; }

    [JsonPropertyName("echo_chronicle")]
    public bool EchoChronicle { get; set; }

    [JsonPropertyName("orwd_explore")]
    public bool OrwdExplore { get; set; }

    [JsonPropertyName("orwd_suggest")]
    public bool OrwdSuggest { get; set; }

    [JsonPropertyName("orwd_brief")]
    public bool OrwdBrief { get; set; }

    [JsonPropertyName("mist_collab")]
    public bool MistCollab { get; set; }

    [JsonPropertyName("inum_multihost")]
    public bool InumMultihost { get; set; }

    [JsonPropertyName("trace_overlay")]
    public bool TraceOverlay { get; set; }
}

public sealed class OooModelUsageLimitDto
{
    [JsonPropertyName("monthly_suggest_calls")]
    public int? MonthlySuggestCalls { get; set; }

    [JsonPropertyName("monthly_land_count")]
    public int? MonthlyLandCount { get; set; }

    [JsonPropertyName("monthly_explore_creates")]
    public int? MonthlyExploreCreates { get; set; }

    [JsonPropertyName("max_concurrent_products")]
    public int? MaxConcurrentProducts { get; set; }

    [JsonPropertyName("note")]
    public string? Note { get; set; }
}

public sealed class OooHostModelDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [JsonPropertyName("label")]
    public string Label { get; set; } = "";

    [JsonPropertyName("tag")]
    public string? Tag { get; set; }

    [JsonPropertyName("size")]
    public string? Size { get; set; }

    [JsonPropertyName("description")]
    public string? Description { get; set; }

    [JsonPropertyName("entitled")]
    public bool Entitled { get; set; }

    [JsonPropertyName("capabilities")]
    public OooCapabilitiesDto? Capabilities { get; set; }

    [JsonPropertyName("usage_limit")]
    public OooModelUsageLimitDto? UsageLimit { get; set; }
}
