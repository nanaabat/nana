using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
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

    /// <summary>
    /// Cross-process lock so Rhino + Desk + install scripts never rotate the same
    /// Supabase refresh token concurrently (that yields "Already Used" and hard-locks Connect).
    /// </summary>
    private static readonly Mutex RefreshMutex = new(false, @"Local\OooEsiDesktopRefresh");
    private static readonly object ConnectGateFlightLock = new();
    private static readonly object ConfigWriteLock = new();
    private static Task<ConnectGateResult>? _connectGateInFlight;

    /// <summary>Last refresh failure code for diagnostics (OooEsiStatus / Connect messages).</summary>
    public static string? LastRefreshFailure { get; private set; }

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
        public string? RefreshToken { get; set; }

        /// <summary>Echo Setup writes snake_case; keep that key so reconnect hits the same Render Core.</summary>
        [JsonPropertyName("ooo_endpoint")]
        public string? OooEndpoint { get; set; }

        /// <summary>Active host profile id (esi-test | tryesi | hostname slug).</summary>
        public string? ActiveProfile { get; set; }

        public string? DeviceId { get; set; }

        /// <summary>AWS Echo device lease (CAD parking permit). Not a GoTrue refresh token.</summary>
        public string? DeviceLeaseToken { get; set; }

        public string? DeviceLeaseExpiresAt { get; set; }
    }

    public static string ConfigDir() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".esi");

    public static string ConfigFilePath() => Path.Combine(ConfigDir(), "config.json");

    public static string ProfilesDir() => Path.Combine(ConfigDir(), "profiles");

    public static string ProfileFilePath(string profileId) =>
        Path.Combine(ProfilesDir(), $"{SanitizeProfileId(profileId)}.json");

    public static readonly string[] KnownProfileIds = { "esi-test", "tryesi" };

    /// <summary>Map Esi web app URL to a stable profile id (esi-test / tryesi / hostname slug).</summary>
    public static string ResolveProfileId(string? appUrl)
    {
        var raw = (appUrl ?? "").Trim();
        if (string.IsNullOrWhiteSpace(raw)) return "unknown";
        var host = raw;
        try
        {
            if (raw.IndexOf("://", StringComparison.Ordinal) < 0)
                raw = "https://" + raw;
            host = new Uri(raw).Host;
        }
        catch
        {
            var stripped = raw;
            if (stripped.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                stripped = stripped.Substring("https://".Length);
            else if (stripped.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
                stripped = stripped.Substring("http://".Length);
            host = stripped.Split('/')[0];
        }

        host = (host ?? "").Trim().ToLowerInvariant();
        if (host == "esi-test.vercel.app"
            || host.StartsWith("esi-test", StringComparison.Ordinal)
            || host.StartsWith("m7k9n2", StringComparison.Ordinal))
            return "esi-test";
        if (host == "tryesi.com"
            || host == "www.tryesi.com"
            || host.StartsWith("p4x2q8", StringComparison.Ordinal)
            || host.IndexOf("tryesi", StringComparison.Ordinal) >= 0)
            return "tryesi";

        var slug = System.Text.RegularExpressions.Regex.Replace(host, @"[^a-z0-9.\-]+", "-")
            .Trim('-');
        if (string.IsNullOrWhiteSpace(slug)) return "unknown";
        return slug.Length > 64 ? slug.Substring(0, 64) : slug;
    }

    public static string? ActiveProfileId
    {
        get
        {
            var cfg = TryLoadConfig();
            if (!string.IsNullOrWhiteSpace(cfg?.ActiveProfile))
                return SanitizeProfileId(cfg!.ActiveProfile!);
            if (!string.IsNullOrWhiteSpace(cfg?.AppUrl))
                return ResolveProfileId(cfg!.AppUrl);
            return null;
        }
    }

    public static bool ProfileExists(string profileId)
    {
        try
        {
            return File.Exists(ProfileFilePath(profileId));
        }
        catch
        {
            return false;
        }
    }

    public static IReadOnlyList<string> ListSavedProfileIds()
    {
        var found = new List<string>();
        try
        {
            var dir = ProfilesDir();
            if (!Directory.Exists(dir)) return found;
            foreach (var path in Directory.EnumerateFiles(dir, "*.json"))
            {
                var id = Path.GetFileNameWithoutExtension(path);
                if (!string.IsNullOrWhiteSpace(id))
                    found.Add(id);
            }
        }
        catch
        {
            // ignore
        }

        found.Sort(StringComparer.Ordinal);
        return found;
    }

    /// <summary>
    /// Switch active host profile. Does not migrate vaults across Cores.
    /// Returns false when the profile file is missing.
    /// </summary>
    public static bool ActivateProfile(string profileId)
    {
        var id = SanitizeProfileId(profileId);
        if (string.IsNullOrWhiteSpace(id)) return false;
        var path = ProfileFilePath(id);
        if (!File.Exists(path)) return false;
        try
        {
            var cfg = JsonSerializer.Deserialize<EsiLocalConfig>(File.ReadAllText(path), JsonOptions);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.AppUrl)) return false;
            cfg.ActiveProfile = id;
            WriteActiveAndProfile(cfg);
            _cachedToken = null;
            if (!string.IsNullOrWhiteSpace(cfg.AccessToken))
                AccessToken = cfg.AccessToken;
            lock (VaultLinkCacheGate)
                VaultLinkCache.Clear();
            LastRefreshFailure = null;
            EmitFireAndForget("esi.host_switched", new Dictionary<string, object>
            {
                ["profile_id"] = id,
                ["app_host"] = ResolveProfileId(cfg.AppUrl),
            });
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static string SanitizeProfileId(string profileId)
    {
        var id = (profileId ?? "").Trim().ToLowerInvariant();
        id = System.Text.RegularExpressions.Regex.Replace(id, @"[^a-z0-9.\-_]+", "-").Trim('-');
        if (id.Length > 64) id = id.Substring(0, 64);
        return id;
    }

    private static EsiLocalConfig? TryLoadConfig()
    {
        try
        {
            EnsureLegacyProfileMigration();
            var path = ConfigFilePath();
            var cfg = TryReadConfigFile(path);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.AppUrl)) return null;

            // Prefer the dedicated profile file when activeProfile points at one.
            // A wiped profile must not hide a good config.json (Connect then looks signed out).
            var profileId = !string.IsNullOrWhiteSpace(cfg.ActiveProfile)
                ? SanitizeProfileId(cfg.ActiveProfile!)
                : ResolveProfileId(cfg.AppUrl);
            if (!string.IsNullOrWhiteSpace(profileId))
            {
                var profilePath = ProfileFilePath(profileId!);
                var fromProfile = TryReadConfigFile(profilePath);
                if (fromProfile is not null && !string.IsNullOrWhiteSpace(fromProfile.AppUrl))
                {
                    fromProfile.ActiveProfile = profileId;
                    return fromProfile;
                }

                if (File.Exists(profilePath))
                    TryHealProfileFromActive(profilePath, cfg, profileId!);
            }

            return cfg;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Read one config file. Returns null when the file is missing, empty, or not JSON.
    /// A hard power-off (or Win32 ReplaceFile) can zero-fill the file: same length, all
    /// NULs. That must not throw out of <see cref="TryLoadConfig"/>, and it must not sign
    /// the machine out: <see cref="DurableConfigFile"/> heals from the last good .bak copy.
    /// </summary>
    private static EsiLocalConfig? TryReadConfigFile(string? path)
    {
        try
        {
            var text = DurableConfigFile.ReadWithBackup(path, t => ParseConfigText(t) is not null);
            return text is null ? null : ParseConfigText(text);
        }
        catch
        {
            return null;
        }
    }

    private static EsiLocalConfig? ParseConfigText(string text)
    {
        try
        {
            return JsonSerializer.Deserialize<EsiLocalConfig>(text.TrimStart('\uFEFF'), JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static void TryHealProfileFromActive(string profilePath, EsiLocalConfig cfg, string profileId)
    {
        try
        {
            cfg.ActiveProfile = profileId;
            AtomicWriteUtf8(profilePath, JsonSerializer.Serialize(cfg, JsonOptions));
        }
        catch
        {
            // Read path must still return the active config.
        }
    }

    /// <summary>One-time: copy legacy single config.json into profiles/{id}.json.</summary>
    private static void EnsureLegacyProfileMigration()
    {
        try
        {
            var path = ConfigFilePath();
            if (!File.Exists(path)) return;
            var cfg = TryReadConfigFile(path);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.AppUrl)) return;
            var id = !string.IsNullOrWhiteSpace(cfg.ActiveProfile)
                ? SanitizeProfileId(cfg.ActiveProfile!)
                : ResolveProfileId(cfg.AppUrl);
            var profilePath = ProfileFilePath(id);
            if (File.Exists(profilePath)) return;
            Directory.CreateDirectory(ProfilesDir());
            cfg.ActiveProfile = id;
            AtomicWriteUtf8(profilePath, JsonSerializer.Serialize(cfg, JsonOptions));
            AtomicWriteUtf8(path, JsonSerializer.Serialize(cfg, JsonOptions));
        }
        catch
        {
            // must not break modeling
        }
    }

    private static void WriteActiveAndProfile(EsiLocalConfig cfg)
    {
        var dir = ConfigDir();
        Directory.CreateDirectory(dir);
        Directory.CreateDirectory(ProfilesDir());
        if (string.IsNullOrWhiteSpace(cfg.ActiveProfile) && !string.IsNullOrWhiteSpace(cfg.AppUrl))
            cfg.ActiveProfile = ResolveProfileId(cfg.AppUrl);
        var json = JsonSerializer.Serialize(cfg, JsonOptions);
        AtomicWriteUtf8(ConfigFilePath(), json);
        if (!string.IsNullOrWhiteSpace(cfg.ActiveProfile))
            AtomicWriteUtf8(ProfileFilePath(cfg.ActiveProfile!), json);
    }

    private static EsiLocalConfig? TryLoadConfigFileOnly()
    {
        try
        {
            return TryReadConfigFile(ConfigFilePath());
        }
        catch
        {
            return null;
        }
    }

    private static EsiLocalConfig? TryLoadProfileFile(string profileId)
    {
        try
        {
            var id = SanitizeProfileId(profileId);
            var cfg = TryReadConfigFile(ProfileFilePath(id));
            if (cfg is not null)
                cfg.ActiveProfile = id;
            return cfg;
        }
        catch
        {
            return null;
        }
    }

    internal static string RefreshLockPath(string profileId) =>
        Path.Combine(ProfilesDir(), SanitizeProfileId(profileId) + ".refresh.lock");

    internal static string RefreshLockDirPath(string profileId) =>
        Path.Combine(ProfilesDir(), SanitizeProfileId(profileId) + ".refresh.lockdir");

    private sealed class RefreshCrossLock : IDisposable
    {
        public FileStream? Stream;
        public string? Dir;

        public void Dispose()
        {
            try { Stream?.Dispose(); } catch { /* ignore */ }
            try
            {
                if (!string.IsNullOrEmpty(Dir) && Directory.Exists(Dir))
                    Directory.Delete(Dir, recursive: false);
            }
            catch { /* ignore */ }
        }
    }

    private static RefreshCrossLock? TryAcquireRefreshFileLock(string profileId, TimeSpan timeout)
    {
        try
        {
            Directory.CreateDirectory(ProfilesDir());
        }
        catch
        {
            return null;
        }

        var lockDir = RefreshLockDirPath(profileId);
        var lockFile = RefreshLockPath(profileId);
        var deadline = DateTime.UtcNow + timeout;
        while (DateTime.UtcNow <= deadline)
        {
            var createdDir = false;
            try
            {
                if (Directory.Exists(lockDir))
                {
                    // A crashed refresh leaves the dir forever. Live refreshes finish
                    // well inside 45s (HTTP timeout is 15s). Steal only a stale dir.
                    try
                    {
                        var age = DateTime.UtcNow - Directory.GetCreationTimeUtc(lockDir);
                        if (age > TimeSpan.FromSeconds(45))
                            Directory.Delete(lockDir, recursive: false);
                    }
                    catch
                    {
                        // Still held, or not empty.
                    }

                    if (Directory.Exists(lockDir))
                    {
                        Thread.Sleep(250);
                        continue;
                    }
                }

                Directory.CreateDirectory(lockDir);
                createdDir = true;
                var stream = new FileStream(
                    lockFile,
                    FileMode.OpenOrCreate,
                    FileAccess.ReadWrite,
                    FileShare.None);
                return new RefreshCrossLock { Stream = stream, Dir = lockDir };
            }
            catch (IOException)
            {
                if (createdDir)
                {
                    try { Directory.Delete(lockDir, false); } catch { /* ignore */ }
                }
                Thread.Sleep(250);
            }
            catch
            {
                return null;
            }
        }

        return null;
    }

    private static void AtomicWriteUtf8(string path, string contents)
    {
        // Power loss right after a write zero-filled config.json + profiles/tryesi.json
        // (same length, all NULs) and signed Dood out mid-session. DurableConfigFile
        // flushes the destination and keeps the last good bytes in .bak.
        lock (ConfigWriteLock)
        {
            DurableConfigFile.WriteUtf8(path, contents);
        }
    }

    public static string OrwdSetupFilePath() => Path.Combine(ConfigDir(), "orwd-setup.json");

    public static string MistSetupFilePath() => Path.Combine(ConfigDir(), "mist-setup.json");

    /// <summary>Legacy path from early Forward Setup builds.</summary>
    public static string ForwardSetupFilePath() => Path.Combine(ConfigDir(), "forward-setup.json");

    /// <summary>True when ORWD Setup wrote ~/.esi/orwd-setup.json (or legacy forward-setup.json).</summary>
    public static bool IsOrwdConfigured
    {
        get
        {
            foreach (var path in new[] { OrwdSetupFilePath(), ForwardSetupFilePath() })
            {
                try
                {
                    if (File.Exists(path) && new FileInfo(path).Length > 10)
                        return true;
                }
                catch
                {
                    // ignore
                }
            }
            return false;
        }
    }

    /// <summary>@deprecated Prefer <see cref="IsOrwdConfigured"/>.</summary>
    public static bool IsForwardConfigured => IsOrwdConfigured;

    /// <summary>True when Mist Setup wrote ~/.esi/mist-setup.json.</summary>
    public static bool IsMistConfigured
    {
        get
        {
            try
            {
                var path = MistSetupFilePath();
                if (File.Exists(path) && new FileInfo(path).Length > 10)
                    return true;
            }
            catch
            {
                // ignore
            }
            return false;
        }
    }

    /// <summary>True when Trace Setup wrote ~/.esi/trace-setup.json or OOO_TRACE=1.</summary>
    public static bool IsTraceConfigured
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_TRACE");
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            try
            {
                var path = Path.Combine(ConfigDir(), "trace-setup.json");
                if (File.Exists(path) && new FileInfo(path).Length > 10)
                    return true;
            }
            catch
            {
                // ignore
            }
            return false;
        }
    }

    public static string TokenFilePath() => Path.Combine(ConfigDir(), "access_token");

    public static string? AccessToken
    {
        get
        {
            // Prefer a non-expired disk token when the in-memory cache is stale.
            // External Echo Setup / refresh can rewrite ~/.esi while Rhino is open.
            if (!string.IsNullOrWhiteSpace(_cachedToken)
                && !TokenExpiresWithin(_cachedToken!, TimeSpan.FromMinutes(1)))
                return _cachedToken;

            var fromConfig = TryLoadConfig()?.AccessToken;
            if (!string.IsNullOrWhiteSpace(fromConfig))
            {
                _cachedToken = fromConfig.Trim();
                return _cachedToken;
            }
            if (!string.IsNullOrWhiteSpace(_cachedToken))
                return _cachedToken;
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

    public static string? RefreshToken
    {
        get
        {
            var fromConfig = TryLoadConfig()?.RefreshToken;
            return string.IsNullOrWhiteSpace(fromConfig) ? null : fromConfig.Trim();
        }
    }

    /// <summary>
    /// Persist access + refresh tokens to that host profile. Writes config.json only when
    /// the profile is the active host so esi-test and tryesi never overwrite each other.
    /// Returns false if disk write failed (caller must not treat refresh as durable).
    /// </summary>
    public static bool PersistTokens(string accessToken, string? refreshToken = null) =>
        PersistTokens(accessToken, refreshToken, profileId: null);

    public static bool PersistTokens(string accessToken, string? refreshToken, string? profileId)
    {
        AccessToken = accessToken;
        Exception? last = null;
        for (var attempt = 0; attempt < 3; attempt++)
        {
            try
            {
                var id = !string.IsNullOrWhiteSpace(profileId)
                    ? SanitizeProfileId(profileId!)
                    : ActiveProfileId;
                var cfg = (!string.IsNullOrWhiteSpace(id) ? TryLoadProfileFile(id!) : null)
                          ?? TryLoadConfig()
                          ?? new EsiLocalConfig { AppUrl = AppUrl };
                cfg.AccessToken = accessToken.Trim();
                if (!string.IsNullOrWhiteSpace(refreshToken))
                    cfg.RefreshToken = refreshToken.Trim();
                if (string.IsNullOrWhiteSpace(cfg.AppUrl) && !string.IsNullOrWhiteSpace(AppUrl))
                    cfg.AppUrl = AppUrl;
                if (string.IsNullOrWhiteSpace(id) && !string.IsNullOrWhiteSpace(cfg.AppUrl))
                    id = ResolveProfileId(cfg.AppUrl);
                if (string.IsNullOrWhiteSpace(cfg.ActiveProfile))
                    cfg.ActiveProfile = id;

                Directory.CreateDirectory(ConfigDir());
                Directory.CreateDirectory(ProfilesDir());
                var json = JsonSerializer.Serialize(cfg, JsonOptions);
                if (!string.IsNullOrWhiteSpace(id))
                    AtomicWriteUtf8(ProfileFilePath(id!), json);

                var activeFile = TryLoadConfigFileOnly();
                var activeId = !string.IsNullOrWhiteSpace(activeFile?.ActiveProfile)
                    ? SanitizeProfileId(activeFile!.ActiveProfile!)
                    : (!string.IsNullOrWhiteSpace(activeFile?.AppUrl)
                        ? ResolveProfileId(activeFile.AppUrl)
                        : null);
                if (string.IsNullOrWhiteSpace(activeId)
                    || string.Equals(activeId, id, StringComparison.OrdinalIgnoreCase))
                    AtomicWriteUtf8(ConfigFilePath(), json);

                last = null;
                break;
            }
            catch (Exception ex)
            {
                last = ex;
                Thread.Sleep(50);
            }
        }

        if (last is not null)
        {
            LastRefreshFailure = "persist_failed";
            return false;
        }

        return true;
    }

    private static bool TokenExpiresWithin(string jwt, TimeSpan within)
    {
        try
        {
            var parts = jwt.Split('.');
            if (parts.Length < 2) return true;
            var payload = parts[1].Replace('-', '+').Replace('_', '/');
            switch (payload.Length % 4)
            {
                case 2: payload += "=="; break;
                case 3: payload += "="; break;
            }

            using var doc = JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(payload)));
            if (!doc.RootElement.TryGetProperty("exp", out var expEl)) return true;
            var exp = DateTimeOffset.FromUnixTimeSeconds(expEl.GetInt64());
            return exp <= DateTimeOffset.UtcNow.Add(within);
        }
        catch
        {
            return true;
        }
    }

    /// <summary>Renew GoTrue JWT using refresh_token stored by Echo Setup.</summary>
    public static Task<bool> TryRefreshAccessTokenAsync(CancellationToken ct = default)
    {
        // Device permit is the CAD session. Never rotate GoTrue while it is present,
        // including vault link. A second ticket was owning new vaults off Time Machine.
        if (HasDeviceLease)
        {
            LastRefreshFailure = null;
            return Task.FromResult(true);
        }

        // Win32 Mutex is thread-affine: WaitOne and ReleaseMutex MUST run on the same
        // thread. Acquiring in Task.Run then awaiting HTTP leaked the lock, so every
        // later OooConnect hit "sign-in was busy".
        return Task.Run(() => TryRefreshAccessTokenOnMutexThread(ct), ct);
    }

    private static bool TryRefreshAccessTokenOnMutexThread(CancellationToken ct)
    {
        var profileId = ActiveProfileId ?? "unknown";
        var acquired = false;
        RefreshCrossLock? fileLock = null;
        try
        {
            try
            {
                acquired = RefreshMutex.WaitOne(TimeSpan.FromSeconds(20));
            }
            catch (AbandonedMutexException)
            {
                acquired = true;
            }

            fileLock = TryAcquireRefreshFileLock(profileId, TimeSpan.FromSeconds(20));

            if (!acquired && fileLock is null)
            {
                LastRefreshFailure = "refresh_lock_timeout";
                for (var i = 0; i < 8; i++)
                {
                    Thread.Sleep(400);
                    var raced = TryLoadProfileFile(profileId) ?? TryLoadConfig();
                    var racedAccess = string.IsNullOrWhiteSpace(raced?.AccessToken)
                        ? null
                        : raced!.AccessToken!.Trim();
                    if (!string.IsNullOrWhiteSpace(racedAccess)
                        && !TokenExpiresWithin(racedAccess, TimeSpan.FromMinutes(1)))
                    {
                        AccessToken = racedAccess;
                        LastRefreshFailure = null;
                        return true;
                    }
                }
                return false;
            }

            return RefreshAccessTokenWhileHoldingMutexAsync(ct, profileId).GetAwaiter().GetResult();
        }
        finally
        {
            try { fileLock?.Dispose(); } catch { /* ignore */ }
            if (acquired)
            {
                try { RefreshMutex.ReleaseMutex(); }
                catch { /* ignore */ }
            }
        }
    }

    private static async Task<bool> RefreshAccessTokenWhileHoldingMutexAsync(
        CancellationToken ct,
        string profileId)
    {
        var cfg = TryLoadProfileFile(profileId) ?? TryLoadConfig();
        var appUrl = NormalizeBaseUrl(cfg?.AppUrl)
                     ?? NormalizeBaseUrl(Environment.GetEnvironmentVariable("ESI_APP_URL")
                                         ?? Environment.GetEnvironmentVariable("OOO_ESI_URL"));
        var refresh = string.IsNullOrWhiteSpace(cfg?.RefreshToken) ? null : cfg!.RefreshToken!.Trim();
        var accessOnDisk = string.IsNullOrWhiteSpace(cfg?.AccessToken) ? null : cfg!.AccessToken!.Trim();

        if (!string.IsNullOrWhiteSpace(accessOnDisk)
            && !TokenExpiresWithin(accessOnDisk, TimeSpan.FromMinutes(10)))
        {
            AccessToken = accessOnDisk;
            LastRefreshFailure = null;
            return true;
        }

        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(refresh))
        {
            LastRefreshFailure = "missing_refresh_token";
            return false;
        }

        try
        {
            using var http = new HttpClient
            {
                BaseAddress = new Uri(appUrl.TrimEnd('/') + "/"),
                Timeout = TimeSpan.FromSeconds(15),
            };
            HttpResponseMessage? resp = null;
            Exception? lastNet = null;
            for (var attempt = 0; attempt < 2; attempt++)
            {
                try
                {
                    resp = await http
                        .PostAsJsonAsync(
                            "api/desktop/auth/refresh",
                            new { refresh_token = refresh },
                            JsonOptions,
                            ct)
                        .ConfigureAwait(false);
                    lastNet = null;
                    break;
                }
                catch (OperationCanceledException) when (!ct.IsCancellationRequested)
                {
                    lastNet = new TimeoutException("refresh timed out");
                    LastRefreshFailure = "refresh_timeout";
                }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
                {
                    lastNet = ex;
                    LastRefreshFailure = "refresh_network";
                    try { await Task.Delay(400, ct).ConfigureAwait(false); } catch { /* ignore */ }
                }
            }
            if (resp is null)
            {
                if (lastNet is TimeoutException)
                    LastRefreshFailure = "refresh_timeout";
                else
                    LastRefreshFailure = "refresh_network";
                return false;
            }
            if (resp.IsSuccessStatusCode)
            {
                var body = await resp.Content.ReadFromJsonAsync<RefreshResponse>(JsonOptions, ct)
                    .ConfigureAwait(false);
                if (body?.Token is null || string.IsNullOrWhiteSpace(body.Token))
                {
                    LastRefreshFailure = "refresh_empty_token";
                    return false;
                }

                if (!PersistTokens(body.Token, body.RefreshToken ?? refresh, profileId))
                    return false;
                LastRefreshFailure = null;
                return true;
            }

            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            var errCode = TryParseRefreshErrorCode(errBody);
            var alreadyUsed = string.Equals(errCode, "refresh_token_already_used", StringComparison.OrdinalIgnoreCase)
                              || errBody.IndexOf("already_used", StringComparison.OrdinalIgnoreCase) >= 0
                              || errBody.IndexOf("Already Used", StringComparison.OrdinalIgnoreCase) >= 0
                              || errBody.IndexOf("Invalid Refresh Token", StringComparison.OrdinalIgnoreCase) >= 0;

            if (alreadyUsed)
            {
                // Another Echo host may have won the rotation. Prefer disk, then ledger
                // via the same predecessor token, then a newer refresh on disk.
                for (var recover = 0; recover < 4; recover++)
                {
                    await Task.Delay(200 * (recover + 1), ct).ConfigureAwait(false);
                    var again = TryLoadProfileFile(profileId) ?? TryLoadConfig();
                    var newAccess = string.IsNullOrWhiteSpace(again?.AccessToken)
                        ? null
                        : again!.AccessToken!.Trim();
                    var newRefresh = string.IsNullOrWhiteSpace(again?.RefreshToken)
                        ? null
                        : again!.RefreshToken!.Trim();
                    if (!string.IsNullOrWhiteSpace(newAccess)
                        && !string.Equals(newAccess, accessOnDisk, StringComparison.Ordinal)
                        && !TokenExpiresWithin(newAccess, TimeSpan.FromMinutes(2)))
                    {
                        AccessToken = newAccess;
                        LastRefreshFailure = null;
                        return true;
                    }

                    // Same predecessor: server reuse ledger returns the successor pair.
                    using (var httpLedger = new HttpClient
                           {
                               BaseAddress = new Uri(appUrl.TrimEnd('/') + "/"),
                               Timeout = TimeSpan.FromSeconds(15),
                           })
                    {
                        var ledgerResp = await httpLedger
                            .PostAsJsonAsync(
                                "api/desktop/auth/refresh",
                                new { refresh_token = refresh },
                                JsonOptions,
                                ct)
                            .ConfigureAwait(false);
                        if (ledgerResp.IsSuccessStatusCode)
                        {
                            var ledgerBody = await ledgerResp.Content
                                .ReadFromJsonAsync<RefreshResponse>(JsonOptions, ct)
                                .ConfigureAwait(false);
                            if (ledgerBody?.Token is not null
                                && !string.IsNullOrWhiteSpace(ledgerBody.Token)
                                && PersistTokens(
                                    ledgerBody.Token,
                                    ledgerBody.RefreshToken ?? refresh,
                                    profileId))
                            {
                                LastRefreshFailure = null;
                                return true;
                            }
                        }
                    }

                    if (!string.IsNullOrWhiteSpace(newRefresh)
                        && !string.Equals(newRefresh, refresh, StringComparison.Ordinal))
                    {
                        using var http2 = new HttpClient
                        {
                            BaseAddress = new Uri(appUrl.TrimEnd('/') + "/"),
                            Timeout = TimeSpan.FromSeconds(15),
                        };
                        var resp2 = await http2
                            .PostAsJsonAsync(
                                "api/desktop/auth/refresh",
                                new { refresh_token = newRefresh },
                                JsonOptions,
                                ct)
                            .ConfigureAwait(false);
                        if (resp2.IsSuccessStatusCode)
                        {
                            var body2 = await resp2.Content
                                .ReadFromJsonAsync<RefreshResponse>(JsonOptions, ct)
                                .ConfigureAwait(false);
                            if (body2?.Token is not null
                                && !string.IsNullOrWhiteSpace(body2.Token)
                                && PersistTokens(body2.Token, body2.RefreshToken ?? newRefresh, profileId))
                            {
                                LastRefreshFailure = null;
                                return true;
                            }
                        }
                    }
                }

                LastRefreshFailure = "refresh_token_already_used";
                return false;
            }

            if (string.Equals(errCode, "refresh_failed", StringComparison.OrdinalIgnoreCase))
            {
                LastRefreshFailure = "refresh_failed";
                return false;
            }

            LastRefreshFailure = $"refresh_http_{(int)resp.StatusCode}";
            return false;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch
        {
            LastRefreshFailure = "refresh_network";
            return false;
        }
    }

    /// <summary>
    /// Keep the desktop JWT warm so History / Time Machine resume after idle without re-running Echo Setup.
    /// Requires refreshToken in ~/.esi/config.json (written by Echo Setup on tryesi.com / staging).
    /// </summary>
    public static async Task<bool> EnsureAccessTokenFreshAsync(
        TimeSpan? within = null,
        CancellationToken ct = default)
    {
        if (HasDeviceLease)
            return true;

        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(token))
            return await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);

        if (TokenExpiresWithin(token, within ?? TimeSpan.FromMinutes(20)))
            return await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);

        return true;
    }

    /// <summary>Persist hosted Core URL from /api/ooo/session so reconnects hit the same Render Core.</summary>
    public static void PersistOooEndpoint(string? oooEndpoint)
    {
        if (string.IsNullOrWhiteSpace(oooEndpoint)) return;
        try
        {
            var cfg = TryLoadConfig() ?? new EsiLocalConfig { AppUrl = AppUrl };
            cfg.OooEndpoint = oooEndpoint.Trim().TrimEnd('/');
            if (string.IsNullOrWhiteSpace(cfg.AppUrl) && !string.IsNullOrWhiteSpace(AppUrl))
                cfg.AppUrl = AppUrl;
            if (string.IsNullOrWhiteSpace(cfg.ActiveProfile) && !string.IsNullOrWhiteSpace(cfg.AppUrl))
                cfg.ActiveProfile = ResolveProfileId(cfg.AppUrl);

            WriteActiveAndProfile(cfg);
        }
        catch
        {
            // must not break modeling
        }
    }

    public static bool HasRefreshToken => !string.IsNullOrWhiteSpace(RefreshToken);

    public static string? DeviceLeaseToken
    {
        get
        {
            var fromConfig = TryLoadConfig()?.DeviceLeaseToken;
            return string.IsNullOrWhiteSpace(fromConfig) ? null : fromConfig.Trim();
        }
    }

    public static string? DeviceLeaseExpiresAt
    {
        get
        {
            var fromConfig = TryLoadConfig()?.DeviceLeaseExpiresAt;
            return string.IsNullOrWhiteSpace(fromConfig) ? null : fromConfig.Trim();
        }
    }

    /// <summary>
    /// True when this PC has an AWS parking permit that is not past its local expiry.
    /// Missing expires_at still counts (server decides); a past date does not.
    /// </summary>
    public static bool HasDeviceLease
    {
        get
        {
            if (string.IsNullOrWhiteSpace(DeviceLeaseToken)) return false;
            var raw = DeviceLeaseExpiresAt;
            if (string.IsNullOrWhiteSpace(raw)) return true;
            if (!DateTimeOffset.TryParse(raw, out var exp)) return true;
            return exp > DateTimeOffset.UtcNow;
        }
    }

    /// <summary>
    /// CAD may auth with GoTrue JWT and/or AWS device lease. Lease alone is enough
    /// for viewport stills, tip CAD, and chronicle mirrors after Dood Setup.
    /// </summary>
    public static bool HasCadAuth =>
        !string.IsNullOrWhiteSpace(AccessToken) || HasDeviceLease;

    /// <summary>
    /// Bearer for CreateAuthedHttp. Empty string = lease header only (expired/missing JWT).
    /// Null = neither JWT nor lease (caller must refuse).
    /// Matches EnsureConnectAllowedCoreAsync sessionToken rules.
    /// </summary>
    private static string? CadRequestToken()
    {
        var token = AccessToken;
        if (HasDeviceLease
            && (string.IsNullOrWhiteSpace(token) || TokenExpiresWithin(token!, TimeSpan.Zero)))
            return "";
        if (!string.IsNullOrWhiteSpace(token)) return token;
        return null;
    }

    public static string EnsureDeviceId()
    {
        var cfg = TryLoadConfig();
        var existing = cfg?.DeviceId?.Trim();
        if (!string.IsNullOrWhiteSpace(existing) && existing!.Length >= 8)
            return existing;
        var minted = Guid.NewGuid().ToString("N");
        PersistDeviceFields(deviceId: minted, leaseToken: cfg?.DeviceLeaseToken, leaseExpiresAt: cfg?.DeviceLeaseExpiresAt);
        return minted;
    }

    public static bool PersistDeviceFields(string? deviceId, string? leaseToken, string? leaseExpiresAt)
    {
        Exception? last = null;
        for (var attempt = 0; attempt < 3; attempt++)
        {
            try
            {
                var id = ActiveProfileId;
                var cfg = (!string.IsNullOrWhiteSpace(id) ? TryLoadProfileFile(id!) : null)
                          ?? TryLoadConfig()
                          ?? new EsiLocalConfig { AppUrl = AppUrl };
                if (!string.IsNullOrWhiteSpace(deviceId))
                    cfg.DeviceId = deviceId.Trim();
                if (leaseToken != null)
                    cfg.DeviceLeaseToken = string.IsNullOrWhiteSpace(leaseToken) ? null : leaseToken.Trim();
                if (leaseExpiresAt != null)
                    cfg.DeviceLeaseExpiresAt = string.IsNullOrWhiteSpace(leaseExpiresAt) ? null : leaseExpiresAt.Trim();
                if (string.IsNullOrWhiteSpace(cfg.AppUrl) && !string.IsNullOrWhiteSpace(AppUrl))
                    cfg.AppUrl = AppUrl;
                if (string.IsNullOrWhiteSpace(cfg.ActiveProfile) && !string.IsNullOrWhiteSpace(id))
                    cfg.ActiveProfile = id;

                Directory.CreateDirectory(ConfigDir());
                Directory.CreateDirectory(ProfilesDir());
                var json = JsonSerializer.Serialize(cfg, JsonOptions);
                if (!string.IsNullOrWhiteSpace(id))
                    AtomicWriteUtf8(ProfileFilePath(id!), json);
                AtomicWriteUtf8(ConfigFilePath(), json);
                last = null;
                break;
            }
            catch (Exception ex)
            {
                last = ex;
                Thread.Sleep(50);
            }
        }

        return last is null;
    }

    public static void ClearDeviceLease()
    {
        PersistDeviceFields(deviceId: null, leaseToken: "", leaseExpiresAt: "");
    }

    private sealed class RefreshResponse
    {
        [JsonPropertyName("token")]
        public string? Token { get; set; }

        [JsonPropertyName("refresh_token")]
        public string? RefreshToken { get; set; }
    }

    private sealed class RefreshErrorResponse
    {
        [JsonPropertyName("error")]
        public string? Error { get; set; }

        [JsonPropertyName("code")]
        public string? Code { get; set; }
    }

    private static string? TryParseRefreshErrorCode(string? errBody)
    {
        if (string.IsNullOrWhiteSpace(errBody)) return null;
        try
        {
            var parsed = JsonSerializer.Deserialize<RefreshErrorResponse>(errBody, JsonOptions);
            return string.IsNullOrWhiteSpace(parsed?.Code) ? null : parsed!.Code!.Trim();
        }
        catch
        {
            return null;
        }
    }

    public sealed class VaultLinkResponse
    {
        [JsonPropertyName("vault_id")]
        public string VaultId { get; set; } = "";

        [JsonPropertyName("esi_project_id")]
        public string EsiProjectId { get; set; } = "";

        [JsonPropertyName("esi_project_url")]
        public string EsiProjectUrl { get; set; } = "";

        /// <summary>Fresh Core bearer including this vault grant (hosted Mist v2).</summary>
        [JsonPropertyName("core_token")]
        public string? CoreToken { get; set; }

        /// <summary>owner / maintainer / contributor / reviewer / viewer when joining a shared vault.</summary>
        [JsonPropertyName("membership_role")]
        public string? MembershipRole { get; set; }
    }

    /// <summary>Last LinkVaultAsync failure (HTTP body or transport) for Connect diagnostics.</summary>
    public static string? LastLinkFailure { get; private set; }

    public sealed class ForkProjectResponse
    {
        [JsonPropertyName("project")]
        public ForkProjectPayload? Project { get; set; }

        [JsonPropertyName("fork")]
        public ForkCopyPayload? Fork { get; set; }

        [JsonPropertyName("ooo_config")]
        public JsonElement? OooConfig { get; set; }

        [JsonPropertyName("error")]
        public string? Error { get; set; }
    }

    public sealed class ForkGateResponse
    {
        [JsonPropertyName("can_fork")]
        public bool CanFork { get; set; } = true;

        [JsonPropertyName("tip_ready")]
        public bool TipReady { get; set; }

        [JsonPropertyName("tip_filename")]
        public string? TipFilename { get; set; }

        [JsonPropertyName("open_exact_hint")]
        public string? OpenExactHint { get; set; }

        [JsonPropertyName("license")]
        public string? License { get; set; }

        [JsonPropertyName("license_title")]
        public string? LicenseTitle { get; set; }

        [JsonPropertyName("license_requires_accept")]
        public bool LicenseRequiresAccept { get; set; }

        [JsonPropertyName("is_foreign")]
        public bool IsForeign { get; set; }

        [JsonPropertyName("error")]
        public string? Error { get; set; }
    }

    /// <summary>Preflight tip CAD + foreign license before Open Exact packaging.</summary>
    public static async Task<ForkGateResponse?> GetForkGateAsync(
        string parentEsiProjectId,
        CancellationToken ct = default)
    {
        if (!IsConfigured || !HasCadAuth)
            return new ForkGateResponse { CanFork = false, Error = "Esi sign-in required - open Doud from /dood." };
        if (string.IsNullOrWhiteSpace(parentEsiProjectId))
            return new ForkGateResponse { CanFork = false, Error = "No Esi project linked." };

        var token = CadRequestToken();
        if (token is null)
            return new ForkGateResponse { CanFork = false, Error = "Esi sign-in required - open Doud from /dood." };
        using var http = CreateAuthedHttp(AppUrl!, token);
        var resp = await http
            .GetAsync($"api/projects/{Uri.EscapeDataString(parentEsiProjectId)}/fork/gate", ct)
            .ConfigureAwait(false);
        var parsed = await resp.Content.ReadFromJsonAsync<ForkGateResponse>(JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            return new ForkGateResponse
            {
                CanFork = false,
                Error = parsed?.Error ?? $"Fork gate failed ({(int)resp.StatusCode})",
                OpenExactHint = parsed?.OpenExactHint,
            };
        }

        return parsed ?? new ForkGateResponse { CanFork = false, Error = "Empty fork gate response" };
    }

    public sealed class ForkProjectPayload
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("title")]
        public string Title { get; set; } = "";

        [JsonPropertyName("slug")]
        public string? Slug { get; set; }
    }

    public sealed class ForkCopyPayload
    {
        [JsonPropertyName("states_copied")]
        public int StatesCopied { get; set; }

        [JsonPropertyName("events_copied")]
        public int EventsCopied { get; set; }

        [JsonPropertyName("moments_copied")]
        public int MomentsCopied { get; set; }

        [JsonPropertyName("tip_state_id")]
        public string? TipStateId { get; set; }

        [JsonPropertyName("child_vault_id")]
        public string? ChildVaultId { get; set; }

        [JsonPropertyName("open_exact_ready")]
        public bool OpenExactReady { get; set; }
    }

    public sealed class ForkHostPackagePayload
    {
        [JsonPropertyName("host_tool")]
        public string HostTool { get; set; } = "rhino";

        [JsonPropertyName("tip_record_id")]
        public string TipRecordId { get; set; } = "";

        [JsonPropertyName("tip_artifact")]
        public ForkTipArtifactPayload TipArtifact { get; set; } = new();

        [JsonPropertyName("history_record_ids")]
        public string[]? HistoryRecordIds { get; set; }

        [JsonPropertyName("geometry_pool_hashes")]
        public string[]? GeometryPoolHashes { get; set; }

        [JsonPropertyName("parent_vault_id")]
        public string? ParentVaultId { get; set; }
    }

    public sealed class ForkTipArtifactPayload
    {
        [JsonPropertyName("content_type")]
        public string ContentType { get; set; } = "application/x-rhino-3dm";

        [JsonPropertyName("content_hash")]
        public string ContentHash { get; set; } = "";

        [JsonPropertyName("byte_length")]
        public long? ByteLength { get; set; }
    }

    /// <summary>Fork an Esi vault with OOO History copied (optional cutoff via at_event_id).</summary>
    public static async Task<ForkProjectResponse?> ForkProjectAsync(
        string parentEsiProjectId,
        string title,
        string? description = null,
        string visibility = "private",
        string copyScope = "head",
        string? atEventId = null,
        string? atStateId = null,
        bool licenseAccepted = false,
        ForkHostPackagePayload? hostPackage = null,
        string? childVaultId = null,
        CancellationToken ct = default)
    {
        if (!IsConfigured || !HasCadAuth)
            return new ForkProjectResponse { Error = "Esi sign-in required - open Doud from /dood." };
        if (string.IsNullOrWhiteSpace(parentEsiProjectId))
            return new ForkProjectResponse { Error = "No Esi project linked - Connect (dc)." };

        var token = CadRequestToken();
        if (token is null)
            return new ForkProjectResponse { Error = "Esi sign-in required - open Doud from /dood." };
        using var http = CreateAuthedHttp(AppUrl!, token);
        var body = new Dictionary<string, object?>
        {
            ["title"] = title,
            ["description"] = description,
            ["visibility"] = visibility,
            ["copy_scope"] = copyScope,
        };
        if (!string.IsNullOrWhiteSpace(atEventId)) body["at_event_id"] = atEventId;
        if (!string.IsNullOrWhiteSpace(atStateId)) body["at_state_id"] = atStateId;
        if (licenseAccepted) body["license_accepted"] = true;
        if (!string.IsNullOrWhiteSpace(childVaultId)) body["child_vault_id"] = childVaultId;
        if (hostPackage is not null) body["host_package"] = hostPackage;

        var resp = await http
            .PostAsJsonAsync($"api/projects/{parentEsiProjectId}/fork", body, JsonOptions, ct)
            .ConfigureAwait(false);
        var parsed = await resp.Content.ReadFromJsonAsync<ForkProjectResponse>(JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            return new ForkProjectResponse
            {
                Error = parsed?.Error ?? $"Fork failed ({(int)resp.StatusCode})",
            };
        }

        if (parsed?.Project is { Id: { Length: > 0 } } project)
        {
            var vaultId = parsed.Fork?.ChildVaultId;
            if (string.IsNullOrWhiteSpace(vaultId)) vaultId = childVaultId;
            if (string.IsNullOrWhiteSpace(vaultId)) vaultId = project.Id;
            RememberVaultLink(vaultId, project.Id, $"{AppUrl!.TrimEnd('/')}/projects/{project.Id}");
            RememberVaultLink(project.Id, project.Id, $"{AppUrl!.TrimEnd('/')}/projects/{project.Id}");
        }

        return parsed;
    }

    private static readonly object VaultLinkCacheGate = new();
    private static readonly Dictionary<string, (string EsiProjectId, string EsiProjectUrl)> VaultLinkCache =
        new(StringComparer.Ordinal);

    private static void RememberVaultLink(string? vaultId, string? esiProjectId, string? esiProjectUrl)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(esiProjectId)) return;
        lock (VaultLinkCacheGate)
        {
            VaultLinkCache[vaultId] = (
                esiProjectId,
                string.IsNullOrWhiteSpace(esiProjectUrl) ? "" : esiProjectUrl);
        }
    }

    private static void CacheLinkedVaults(LinkedVaultPayload[]? links)
    {
        if (links is not { Length: > 0 }) return;
        var grants = new List<MistVaultGrantPayload>();
        foreach (var link in links)
        {
            RememberVaultLink(link.VaultId, link.EsiProjectId, link.EsiProjectUrl);
            if (!string.IsNullOrWhiteSpace(link.MembershipRole) && !string.IsNullOrWhiteSpace(link.VaultId))
            {
                grants.Add(new MistVaultGrantPayload
                {
                    VaultId = link.VaultId,
                    Role = link.MembershipRole.Trim(),
                });
            }
        }
        if (grants.Count > 0) MistVaultRoles.CacheGrants(grants);
    }

    /// <summary>Resolve Esi projects.id for viewport uploads and chronicle batch sync.</summary>
    public static string? ResolveEsiProjectId(string? vaultId, string? sessionEsiProjectId = null)
    {
        // Prefer vault-link cache so tip CAD / viewport match History (avoid stale session id).
        if (!string.IsNullOrWhiteSpace(vaultId))
        {
            lock (VaultLinkCacheGate)
            {
                if (VaultLinkCache.TryGetValue(vaultId, out var hit)
                    && !string.IsNullOrWhiteSpace(hit.EsiProjectId))
                    return hit.EsiProjectId;
            }
        }
        if (!string.IsNullOrWhiteSpace(sessionEsiProjectId)) return sessionEsiProjectId;
        return null;
    }

    public static string? ResolveEsiProjectUrl(string? vaultId, string? sessionEsiProjectUrl = null)
    {
        if (!string.IsNullOrWhiteSpace(sessionEsiProjectUrl)) return sessionEsiProjectUrl;
        if (string.IsNullOrWhiteSpace(vaultId)) return null;
        lock (VaultLinkCacheGate)
            return VaultLinkCache.TryGetValue(vaultId, out var hit) ? hit.EsiProjectUrl : null;
    }

    /// <summary>Bind OOO vault to Esi project — same memory online and in Rhino.</summary>
    public static async Task<VaultLinkResponse?> LinkVaultAsync(
        string vaultId,
        string? title = null,
        CancellationToken ct = default)
    {
        LastLinkFailure = null;
        if (!IsConfigured)
        {
            LastLinkFailure = "Echo not signed in";
            return null;
        }
        // Parking permit alone is enough (same as /api/ooo/session remint). Do not require GoTrue.
        if (string.IsNullOrWhiteSpace(AccessToken) && !HasDeviceLease)
        {
            LastLinkFailure = "Echo not signed in";
            return null;
        }

        var link = await LinkVaultOnceAsync(vaultId, title, ct).ConfigureAwait(false);
        if (link != null) return link;

        // Permit present: do not remint through GoTrue. One lease-only retry only.
        if (HasDeviceLease)
            return await LinkVaultOnceAsync(vaultId, title, ct).ConfigureAwait(false);

        // No permit yet (first sign-in): one fresh session, then retry.
        var remint = await EnsureConnectAllowedAsync(ct, forceFresh: true).ConfigureAwait(false);
        if (!remint.Ok)
        {
            if (string.IsNullOrWhiteSpace(LastLinkFailure))
                LastLinkFailure = remint.Message ?? "Echo not signed in";
            return null;
        }

        return await LinkVaultOnceAsync(vaultId, title, ct).ConfigureAwait(false);
    }

    private static async Task<VaultLinkResponse?> LinkVaultOnceAsync(
        string vaultId,
        string? title,
        CancellationToken ct)
    {
        // Permit present: send the permit only. A live GoTrue bearer on this
        // request is what attached the vault to the wrong account.
        var linkToken = HasDeviceLease ? "" : (AccessToken ?? "");
        using var http = CreateAuthedHttp(AppUrl!, linkToken);
        var body = new Dictionary<string, string?> { ["vault_id"] = vaultId, ["title"] = title };
        HttpResponseMessage resp;
        try
        {
            resp = await http.PostAsJsonAsync("api/ooo/projects/link", body, JsonOptions, ct)
                .ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            LastLinkFailure = ex.Message;
            return null;
        }

        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            LastLinkFailure = string.IsNullOrWhiteSpace(errBody)
                ? $"HTTP {(int)resp.StatusCode}"
                : errBody.Trim();
            return null;
        }

        var link = await resp.Content.ReadFromJsonAsync<VaultLinkResponse>(JsonOptions, ct)
            .ConfigureAwait(false);
        if (link != null)
        {
            RememberVaultLink(link.VaultId, link.EsiProjectId, link.EsiProjectUrl);
            var role = string.IsNullOrWhiteSpace(link.MembershipRole)
                ? "owner"
                : link.MembershipRole.Trim();
            MistVaultRoles.CacheGrants(new[]
            {
                new MistVaultGrantPayload { VaultId = link.VaultId, Role = role },
            });
        }
        return link;
    }

    /// <summary>Register a Sheet on the Esi vault (optional thread). Fire-and-forget safe.</summary>
    public static async Task<bool> RegisterVaultSheetAsync(
        string esiProjectId,
        string sheetKey,
        string? threadTitle = null,
        CancellationToken ct = default)
    {
        if (!IsConfigured || !HasCadAuth || string.IsNullOrWhiteSpace(esiProjectId))
            return false;
        var key = (sheetKey ?? "").Trim();
        if (key.Length == 0 || key.StartsWith("unsaved:", StringComparison.OrdinalIgnoreCase))
            return false;

        var token = CadRequestToken();
        if (token is null) return false;
        using var http = CreateAuthedHttp(AppUrl!, token);
        var body = new Dictionary<string, string?> { ["sheet_key"] = key };
        var thread = (threadTitle ?? "").Trim();
        if (thread.Length > 0)
            body["thread_title"] = thread;

        try
        {
            var resp = await http
                .PostAsJsonAsync($"api/projects/{esiProjectId}/sheets", body, JsonOptions, ct)
                .ConfigureAwait(false);
            return resp.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Refresh vault title on Esi when the .3dm is saved or renamed.</summary>
    public static void SyncVaultTitleFireAndForget(string vaultId, string? title)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(vaultId)) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await LinkVaultAsync(vaultId, title).ConfigureAwait(false);
            }
            catch
            {
                // title mirror must not break modeling
            }
        });
    }

    /// <summary>
    /// Rename vault display title only (PATCH projects). Does not rename CAD files or folders.
    /// </summary>
    public static async Task<(bool Ok, string? Error)> RenameVaultTitleAsync(
        string vaultId,
        string title,
        CancellationToken ct = default)
    {
        title = (title ?? "").Trim();
        if (title.Length < 2)
            return (false, "Title needs at least 2 characters.");
        if (title.Length > 120)
            return (false, "Title is too long (max 120).");
        if (!IsConfigured || !HasCadAuth)
            return (false, "Echo not signed in.");

        var esiProjectId = ResolveEsiProjectId(vaultId, null);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            var link = await LinkVaultAsync(vaultId, title, ct).ConfigureAwait(false);
            if (link is null)
                return (false, "Could not link vault to Esi.");
            esiProjectId = link.EsiProjectId;
        }

        var token = CadRequestToken();
        if (token is null)
            return (false, "Echo not signed in.");
        using var http = CreateAuthedHttp(AppUrl!, token);
        using var req = new HttpRequestMessage(new HttpMethod("PATCH"), $"api/projects/{esiProjectId}")
        {
            Content = JsonContent.Create(
                new Dictionary<string, string> { ["title"] = title },
                options: JsonOptions),
        };
        var resp = await http.SendAsync(req, ct).ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            var body = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            return (false, string.IsNullOrWhiteSpace(body) ? $"HTTP {(int)resp.StatusCode}" : body);
        }

        // Keep link cache / LinkedVaults titles warm for History dropdown.
        await LinkVaultAsync(vaultId, title, ct).ConfigureAwait(false);
        return (true, null);
    }

    public static void SyncChronicleHistoryFireAndForget(
        string esiProjectId,
        string? projectTitle,
        IReadOnlyList<HistoryEntry> entries,
        string? branchLabel)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(esiProjectId) || entries.Count == 0) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await SyncChronicleHistoryAsync(esiProjectId, projectTitle, entries, branchLabel)
                    .ConfigureAwait(false);
            }
            catch
            {
                // chronicle mirror must not break modeling
            }
        });
    }

    public static async Task SyncChronicleHistoryAsync(
        string esiProjectId,
        string? projectTitle,
        IReadOnlyList<HistoryEntry> entries,
        string? branchLabel,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || !HasCadAuth) return;
        var token = CadRequestToken();
        if (token is null) return;

        using var http = CreateAuthedHttp(appUrl!, token);
        var events = new List<Dictionary<string, object?>>(entries.Count);
        foreach (var entry in entries)
        {
            if (string.IsNullOrWhiteSpace(entry.RecordId)) continue;
            var label = !string.IsNullOrWhiteSpace(entry.Label)
                ? entry.Label
                : (!string.IsNullOrWhiteSpace(entry.Tool) ? entry.Tool : "History step");
            var hostTool = CadHostTool.Normalize(
                !string.IsNullOrWhiteSpace(entry.HostTool) ? entry.HostTool : null);
            var eventName = !string.IsNullOrWhiteSpace(entry.Tool)
                ? entry.Tool
                : $"{hostTool}_action";
            var payload = new Dictionary<string, object?>
            {
                ["actor_label"] = string.IsNullOrWhiteSpace(entry.Actor) ? "Owner" : entry.Actor,
                ["record_id"] = entry.RecordId,
                ["timeline_id"] = entry.TimelineId,
                ["host_tool"] = hostTool,
                ["host_model_id"] = HostModelSelection.ActiveModelId,
                ["branch_kind"] = string.IsNullOrEmpty(entry.TimelineId)
                    || string.Equals(entry.TimelineId, "tl_main", StringComparison.Ordinal)
                    ? "main"
                    : entry.TimelineId.StartsWith("tl_explore_", StringComparison.Ordinal)
                        ? "orwd_explore"
                        : "branch",
            };
            if (entry.ChangeClasses is { Length: > 0 })
                payload["change_classes"] = entry.ChangeClasses;
            if (entry.Channels is { Length: > 0 })
                payload["channels"] = entry.Channels;
            if (entry.ChangeClasses is { Length: > 0 } || entry.Channels is { Length: > 0 })
            {
                payload["change_summary"] = new Dictionary<string, object?>
                {
                    ["classes"] = entry.ChangeClasses ?? Array.Empty<string>(),
                    ["channels"] = entry.Channels ?? Array.Empty<string>(),
                };
            }
            if (entry.AffectedLayers is { Length: > 0 })
            {
                payload["affected_layers"] = entry.AffectedLayers;
                payload["scope_tags"] = entry.AffectedLayers;
            }
            if (!string.IsNullOrWhiteSpace(entry.SheetKey))
            {
                payload["sheet_key"] = entry.SheetKey;
                payload["filename"] = entry.SheetKey;
            }

            events.Add(new Dictionary<string, object?>
            {
                ["client_event_id"] = entry.RecordId,
                ["event_kind"] = "action",
                ["event_name"] = eventName,
                ["change_unit_label"] = label,
                ["branch_name"] = branchLabel ?? "main",
                ["source_tool"] = hostTool,
                ["actor_type"] = "human",
                ["happened_at"] = string.IsNullOrWhiteSpace(entry.Timestamp)
                    ? DateTime.UtcNow.ToString("o")
                    : entry.Timestamp,
                ["payload"] = payload,
            });
        }

        if (events.Count == 0) return;

        var body = new Dictionary<string, object?>
        {
            ["ensure_genesis"] = true,
            ["project_title"] = projectTitle,
            ["events"] = events,
        };

        var resp = await http
            .PostAsJsonAsync($"api/projects/{esiProjectId}/ooo/events", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    public static string? EsiProjectIdFromUrl(string? esiProjectUrl)
    {
        if (string.IsNullOrWhiteSpace(esiProjectUrl)) return null;
        var trimmed = esiProjectUrl.Trim().TrimEnd('/');
        var lastSlash = trimmed.LastIndexOf('/');
        if (lastSlash < 0 || lastSlash >= trimmed.Length - 1) return null;
        return trimmed.Substring(lastSlash + 1);
    }

    /// <summary>
    /// One display-mesh piece. Bytes are the local-frame OOOM. Matrix places it.
    /// Staged means the vault already has this sha256, so the viewport post sends no bytes.
    /// </summary>
    public sealed class DisplayMeshPiece
    {
        public byte[] Bytes { get; }
        public float[] Matrix { get; }
        public string Sha256 { get; }
        public bool Staged { get; set; }

        public DisplayMeshPiece(byte[] bytes, float[]? matrix)
        {
            if (bytes == null || bytes.Length < 16) throw new ArgumentException("empty display mesh");
            Bytes = bytes;
            Matrix = matrix != null && matrix.Length == 16 ? (float[])matrix.Clone() : IdentityMatrix();
            Sha256 = Sha256Hex(bytes);
        }

        public static float[] IdentityMatrix()
        {
            return new float[]
            {
                1f, 0f, 0f, 0f,
                0f, 1f, 0f, 0f,
                0f, 0f, 1f, 0f,
                0f, 0f, 0f, 1f,
            };
        }

        public static float[] Translation(float x, float y, float z)
        {
            var matrix = IdentityMatrix();
            matrix[12] = x;
            matrix[13] = y;
            matrix[14] = z;
            return matrix;
        }

        public static string Sha256Hex(byte[] bytes)
        {
            using (var sha = SHA256.Create())
            {
                var raw = sha.ComputeHash(bytes);
                var sb = new StringBuilder(raw.Length * 2);
                for (var i = 0; i < raw.Length; i++) sb.Append(raw[i].ToString("x2"));
                return sb.ToString();
            }
        }
    }

    /// <summary>
    /// Ask the vault which shape hashes it already has, and upload only the missing ones.
    /// </summary>
    public static async Task StageDisplayMeshesAsync(
        string esiProjectId,
        IReadOnlyList<DisplayMeshPiece> pieces,
        CancellationToken ct = default)
    {
        if (pieces == null || pieces.Count == 0) return;
        if (string.IsNullOrWhiteSpace(AppUrl) || !HasCadAuth) return;
        if (string.IsNullOrWhiteSpace(esiProjectId)) return;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        var token = CadRequestToken();
        if (token is null) return;

        var distinct = new List<DisplayMeshPiece>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var piece in pieces)
        {
            if (piece?.Bytes == null || piece.Bytes.Length < 16) continue;
            if (seen.Add(piece.Sha256)) distinct.Add(piece);
        }
        if (distinct.Count == 0) return;

        using var http = CreateAuthedHttp(AppUrl!, token);
        var missing = new HashSet<string>(StringComparer.Ordinal);
        try
        {
            var hashes = new List<string>(distinct.Count);
            foreach (var piece in distinct) hashes.Add(piece.Sha256);
            var lookupBody = new Dictionary<string, object?> { ["hashes"] = hashes };
            var resp = await http
                .PostAsJsonAsync($"api/projects/{esiProjectId}/ooo/mesh", lookupBody, JsonOptions, ct)
                .ConfigureAwait(false);
            resp.EnsureSuccessStatusCode();
            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync().ConfigureAwait(false));
            if (doc.RootElement.TryGetProperty("missing", out var missingEl) && missingEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in missingEl.EnumerateArray())
                {
                    if (el.ValueKind != JsonValueKind.String) continue;
                    var hash = el.GetString();
                    if (!string.IsNullOrEmpty(hash)) missing.Add(hash!);
                }
            }
            else
            {
                foreach (var piece in distinct) missing.Add(piece.Sha256);
            }
        }
        catch
        {
            foreach (var piece in distinct) missing.Add(piece.Sha256);
        }

        foreach (var piece in distinct)
        {
            if (!missing.Contains(piece.Sha256))
            {
                MarkDisplayMeshStaged(pieces, piece.Sha256);
                continue;
            }
            try
            {
                var putBody = new Dictionary<string, object?>
                {
                    ["blobs"] = new[]
                    {
                        new Dictionary<string, string>
                        {
                            ["hash"] = piece.Sha256,
                            ["mesh_base64"] = Convert.ToBase64String(piece.Bytes),
                        },
                    },
                };
                var put = await http
                    .PostAsJsonAsync($"api/projects/{esiProjectId}/ooo/mesh", putBody, JsonOptions, ct)
                    .ConfigureAwait(false);
                put.EnsureSuccessStatusCode();
                using var putDoc = JsonDocument.Parse(await put.Content.ReadAsStringAsync().ConfigureAwait(false));
                var accepted = false;
                if (putDoc.RootElement.TryGetProperty("stored", out var storedEl) && storedEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var el in storedEl.EnumerateArray())
                    {
                        if (el.ValueKind == JsonValueKind.String && string.Equals(el.GetString(), piece.Sha256, StringComparison.Ordinal))
                            accepted = true;
                    }
                }
                if (accepted) MarkDisplayMeshStaged(pieces, piece.Sha256);
            }
            catch
            {
                // The viewport post inlines bytes for anything still unstaged.
            }
        }
    }

    static void MarkDisplayMeshStaged(IReadOnlyList<DisplayMeshPiece> pieces, string hash)
    {
        foreach (var piece in pieces)
        {
            if (piece != null && string.Equals(piece.Sha256, hash, StringComparison.Ordinal))
                piece.Staged = true;
        }
    }

    public static void UploadViewportFireAndForget(
        string esiProjectId,
        string clientEventId,
        byte[] pngBytes,
        string? label = null)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(esiProjectId) || pngBytes.Length == 0) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await UploadViewportAsync(esiProjectId, clientEventId, pngBytes, label).ConfigureAwait(false);
            }
            catch
            {
                // viewport mirror must not break modeling
            }
        });
    }

    public static async Task UploadViewportAsync(
        string esiProjectId,
        string clientEventId,
        byte[] pngBytes,
        string? label = null,
        CancellationToken ct = default,
        string? role = null,
        byte[]? meshBytes = null,
        IReadOnlyList<DisplayMeshPiece>? meshPieces = null)
    {
        var appUrl = AppUrl;
        // Throw (do not silent-return): ViewportCaptureService must surface the failure.
        if (string.IsNullOrWhiteSpace(appUrl))
            throw new InvalidOperationException("Esi AppUrl not configured. Sign in / Connect first.");
        if (!HasCadAuth)
            throw new InvalidOperationException(
                "Esi session missing. Sign in at /dood, then Connect (dc), then Seal or pause modeling.");
        if (string.IsNullOrWhiteSpace(esiProjectId))
            throw new InvalidOperationException("Esi project id missing for viewport upload.");
        if (pngBytes is null || pngBytes.Length == 0)
            throw new InvalidOperationException("viewport PNG empty");

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        var token = CadRequestToken();
        if (token is null)
            throw new InvalidOperationException(
                "Esi session missing. Sign in at /dood, then Connect (dc), then Seal or pause modeling.");

        using var http = CreateAuthedHttp(appUrl!, token);

        // JSON + base64 — reliable on Vercel (multipart from .NET often fails formData()).
        var body = new Dictionary<string, object?>
        {
            ["client_event_id"] = clientEventId,
            ["preview_base64"] = Convert.ToBase64String(pngBytes),
        };
        if (!string.IsNullOrWhiteSpace(label))
            body["label"] = label;
        if (!string.IsNullOrWhiteSpace(role))
            body["role"] = role.Trim();
        if (meshPieces != null && meshPieces.Count > 0)
        {
            var refs = new List<Dictionary<string, object?>>();
            var inlineBudget = 1_500_000;
            var inlined = 0;
            foreach (var piece in meshPieces)
            {
                if (piece?.Bytes == null || piece.Bytes.Length < 16 || piece.Bytes.Length > 1_800_000) continue;
                var item = new Dictionary<string, object?>
                {
                    ["hash"] = piece.Sha256,
                    ["matrix"] = piece.Matrix,
                };
                if (!piece.Staged && inlined + piece.Bytes.Length <= inlineBudget)
                {
                    item["mesh_base64"] = Convert.ToBase64String(piece.Bytes);
                    inlined += piece.Bytes.Length;
                }
                refs.Add(item);
            }
            if (refs.Count > 0) body["mesh_refs"] = refs;
        }
        else if (meshBytes != null && meshBytes.Length >= 16 && meshBytes.Length <= 1_800_000)
            body["mesh_base64"] = Convert.ToBase64String(meshBytes);

        var resp = await http
            .PostAsJsonAsync($"api/projects/{esiProjectId}/ooo/viewport", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    /// <summary>
    /// Upload exact tip CAD (.3dm) so Chronicle web Download / Open in CAD can serve the host file.
    /// Uses CAS presign (direct-to-storage) so real Rhino sheets bypass the Vercel ~4.5MB body limit.
    /// Fire-and-forget must not break modeling.
    /// </summary>
    public static void UploadTipCadFireAndForget(
        string esiProjectId,
        byte[] tipBytes,
        string filename,
        string? recordId = null,
        string? commitMessage = null)
    {
        if (!IsConfigured
            || string.IsNullOrWhiteSpace(esiProjectId)
            || tipBytes is null
            || tipBytes.Length == 0)
            return;
        // Match server MAX_TIP_BYTES. Larger sheets: Desktop GOS Seal.
        if (tipBytes.Length > 80 * 1024 * 1024) return;

        _ = Task.Run(async () =>
        {
            try
            {
                await UploadTipCadAsync(esiProjectId, tipBytes, filename, recordId, commitMessage)
                    .ConfigureAwait(false);
            }
            catch
            {
                // tip mirror must not break modeling
            }
        });
    }

    public sealed class TipCadCommitResult
    {
        public string StateId { get; set; } = "";
        public string ProjectId { get; set; } = "";
        public string Sha256 { get; set; } = "";
        public string Filename { get; set; } = "";
        public bool Linked { get; set; }
        public bool Reused { get; set; }
    }

    public sealed class TipCadReadinessResult
    {
        public bool TipReady { get; set; }
        public string? TipStateId { get; set; }
        public string? TipFilename { get; set; }
        public string? Reason { get; set; }
        public string? ProjectId { get; set; }
    }

    static string Sha256HexFromBytes(byte[] bytes)
    {
        using var sha = System.Security.Cryptography.SHA256.Create();
        return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
    }

    static string Sha256HexFromFile(string path)
    {
        using var sha = System.Security.Cryptography.SHA256.Create();
        using var stream = File.OpenRead(path);
        var hash = sha.ComputeHash(stream);
        return BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant();
    }

    /// <summary>
    /// Link a Seal to an existing CAS .3dm by hash only (no file read, no storage PUT).
    /// </summary>
    public static Task<TipCadCommitResult> CommitTipCadByHashAsync(
        string esiProjectId,
        string sha256Hex,
        long byteSize,
        string filename,
        string? recordId = null,
        string? commitMessage = null,
        CancellationToken ct = default)
    {
        var hash = (sha256Hex ?? "").Trim().ToLowerInvariant();
        if (hash.Length != 64) throw new ArgumentException("sha256 hex required", nameof(sha256Hex));
        if (byteSize <= 0 || byteSize > 80 * 1024 * 1024)
            throw new ArgumentOutOfRangeException(nameof(byteSize));
        return UploadTipCadInternalAsync(
            esiProjectId,
            hash,
            byteSize,
            filename,
            recordId,
            commitMessage,
            tipBytes: null,
            filePath: null,
            ct);
    }

    public static Task<TipCadCommitResult> UploadTipCadAsync(
        string esiProjectId,
        byte[] tipBytes,
        string filename,
        string? recordId = null,
        string? commitMessage = null,
        CancellationToken ct = default)
    {
        if (tipBytes is null || tipBytes.Length == 0)
            throw new InvalidOperationException("tip CAD bytes empty");
        if (tipBytes.Length > 80 * 1024 * 1024)
            throw new InvalidOperationException("tip CAD exceeds 80 MB limit");
        var hash = Sha256HexFromBytes(tipBytes);
        return UploadTipCadInternalAsync(
            esiProjectId,
            hash,
            tipBytes.Length,
            filename,
            recordId,
            commitMessage,
            tipBytes,
            filePath: null,
            ct);
    }

    /// <summary>Hash the file once; skip loading bytes when CAS already has the blob.</summary>
    public static Task<TipCadCommitResult> UploadTipCadFromFileAsync(
        string esiProjectId,
        string filePath,
        string filename,
        string? recordId = null,
        string? commitMessage = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
            throw new InvalidOperationException("tip CAD file missing");
        var info = new FileInfo(filePath);
        if (info.Length <= 0) throw new InvalidOperationException("tip CAD file empty");
        if (info.Length > 80 * 1024 * 1024)
            throw new InvalidOperationException("tip CAD exceeds 80 MB limit");
        var hash = Sha256HexFromFile(filePath);
        return UploadTipCadInternalAsync(
            esiProjectId,
            hash,
            info.Length,
            filename,
            recordId,
            commitMessage,
            tipBytes: null,
            filePath,
            ct);
    }

    static async Task<TipCadCommitResult> UploadTipCadInternalAsync(
        string esiProjectId,
        string blobHash,
        long byteSize,
        string filename,
        string? recordId,
        string? commitMessage,
        byte[]? tipBytes,
        string? filePath,
        CancellationToken ct)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl))
            throw new InvalidOperationException("Esi AppUrl not configured. Sign in / Connect first.");

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        if (IsConfigured)
        {
            var gate = await EnsureConnectAllowedAsync(ct).ConfigureAwait(false);
            if (!gate.Ok)
            {
                throw new InvalidOperationException(
                    gate.Message ?? "Esi session expired. Connect (dc) or sign in at /dood, then Seal again.");
            }
        }

        var token = CadRequestToken();
        if (token is null)
            throw new InvalidOperationException(
                "Esi session missing. Sign in at /dood, then Connect (dc), then Save or Seal again.");

        var safeName = string.IsNullOrWhiteSpace(filename) ? "tip.3dm" : filename.Trim();
        var msg = string.IsNullOrWhiteSpace(commitMessage)
            ? $"Tip CAD {safeName}"
            : commitMessage!.Trim();

        using var http = CreateAuthedHttp(appUrl!, token);

        var presignBody = new Dictionary<string, object>
        {
            ["project_id"] = esiProjectId,
            ["hash_algo"] = "sha256",
            ["blob_hash"] = blobHash,
            ["byte_size"] = byteSize,
            ["mime_type"] = "application/octet-stream",
        };

        async Task<HttpResponseMessage> PostPresignAsync(HttpClient client) =>
            await client.PostAsJsonAsync("api/cas/presign", presignBody, JsonOptions, ct)
                .ConfigureAwait(false);

        var presignResp = await PostPresignAsync(http).ConfigureAwait(false);
        if (presignResp.StatusCode == System.Net.HttpStatusCode.Unauthorized
            && await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false))
        {
            presignResp.Dispose();
            token = CadRequestToken();
            if (token is not null)
            {
                using var retryHttp = CreateAuthedHttp(appUrl!, token);
                presignResp = await PostPresignAsync(retryHttp).ConfigureAwait(false);
            }
        }

        if (presignResp.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            presignResp.Dispose();
            presignResp = await http
                .PostAsJsonAsync("api/cas/upload-url", presignBody, JsonOptions, ct)
                .ConfigureAwait(false);
        }

        using (presignResp)
        {
            if (!presignResp.IsSuccessStatusCode)
            {
                var err = await presignResp.Content.ReadAsStringAsync().ConfigureAwait(false);
                throw new HttpRequestException(
                    $"tip CAD presign failed ({(int)presignResp.StatusCode}): {TrimErr(err)}");
            }

            var presignJson = await presignResp.Content
                .ReadFromJsonAsync<JsonElement>(JsonOptions, ct)
                .ConfigureAwait(false);
            var exists = presignJson.TryGetProperty("exists", out var existsEl)
                && existsEl.ValueKind == JsonValueKind.True;

            if (!exists)
            {
                byte[] uploadBytes;
                if (tipBytes is { Length: > 0 })
                    uploadBytes = tipBytes;
                else if (!string.IsNullOrWhiteSpace(filePath))
                    uploadBytes = File.ReadAllBytes(filePath!);
                else
                    throw new InvalidOperationException("tip CAD bytes required for first upload");

                if (!presignJson.TryGetProperty("signedUrl", out var urlEl)
                    || urlEl.ValueKind != JsonValueKind.String)
                {
                    throw new HttpRequestException("tip CAD presign missing signedUrl");
                }

                var signedUrl = urlEl.GetString();
                if (string.IsNullOrWhiteSpace(signedUrl))
                    throw new HttpRequestException("tip CAD presign empty signedUrl");

                // AWS S3 presigned PUT: the signature lives in the query string and S3 rejects a
                // second auth mechanism, so no Authorization header. Legacy Storage API URLs
                // still need the upload token as a bearer.
                var s3Signed = IsS3SignedUrl(signedUrl!);
                string? uploadToken = null;
                if (!s3Signed)
                {
                    if (!presignJson.TryGetProperty("token", out var tokenEl)
                        || tokenEl.ValueKind != JsonValueKind.String
                        || string.IsNullOrWhiteSpace(tokenEl.GetString()))
                    {
                        throw new HttpRequestException("tip CAD presign missing token");
                    }
                    uploadToken = tokenEl.GetString();
                }

                using var putReq = new HttpRequestMessage(HttpMethod.Put, signedUrl);
                if (uploadToken is not null)
                    putReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", uploadToken);
                putReq.Content = new ByteArrayContent(uploadBytes);
                putReq.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
                using var putHttp = new HttpClient { Timeout = TimeSpan.FromMinutes(10) };
                using var putResp = await putHttp.SendAsync(putReq, ct).ConfigureAwait(false);
                if (!putResp.IsSuccessStatusCode)
                {
                    var putErr = await putResp.Content.ReadAsStringAsync().ConfigureAwait(false);
                    throw new HttpRequestException(
                        $"tip CAD storage PUT failed ({(int)putResp.StatusCode}): {TrimErr(putErr)}");
                }

                var completeBody = new Dictionary<string, object>
                {
                    ["project_id"] = esiProjectId,
                    ["hash_algo"] = "sha256",
                    ["blob_hash"] = blobHash,
                    ["byte_size"] = byteSize,
                    ["mime_type"] = "application/octet-stream",
                    ["filename"] = safeName,
                };
                using var completeResp = await http
                    .PostAsJsonAsync("api/cas/complete", completeBody, JsonOptions, ct)
                    .ConfigureAwait(false);
                if (!completeResp.IsSuccessStatusCode)
                {
                    var cErr = await completeResp.Content.ReadAsStringAsync().ConfigureAwait(false);
                    if ((int)completeResp.StatusCode != 503
                        && cErr.IndexOf("CAS schema", StringComparison.OrdinalIgnoreCase) < 0)
                    {
                        throw new HttpRequestException(
                            $"tip CAD CAS complete failed ({(int)completeResp.StatusCode}): {TrimErr(cErr)}");
                    }
                }
            }
        }

        return await CommitTipCadStateAsync(
            http,
            esiProjectId,
            blobHash,
            byteSize,
            safeName,
            msg,
            recordId,
            ct).ConfigureAwait(false);
    }

    static async Task<TipCadCommitResult> CommitTipCadStateAsync(
        HttpClient http,
        string esiProjectId,
        string blobHash,
        long byteSize,
        string safeName,
        string msg,
        string? recordId,
        CancellationToken ct)
    {
        var tipBody = new Dictionary<string, object?>
        {
            ["sha256"] = blobHash,
            ["byte_size"] = byteSize,
            ["filename"] = safeName,
            ["commit_message"] = msg,
            ["record_id"] = string.IsNullOrWhiteSpace(recordId) ? null : recordId!.Trim(),
        };
        using var tipResp = await http
            .PostAsJsonAsync($"api/projects/{esiProjectId}/ooo/tip-cad", tipBody, JsonOptions, ct)
            .ConfigureAwait(false);
        if (!tipResp.IsSuccessStatusCode)
        {
            var tErr = await tipResp.Content.ReadAsStringAsync().ConfigureAwait(false);
            throw new HttpRequestException(
                $"tip CAD commit failed ({(int)tipResp.StatusCode}): {TrimErr(tErr)}");
        }

        var tipJson = await tipResp.Content
            .ReadFromJsonAsync<JsonElement>(JsonOptions, ct)
            .ConfigureAwait(false);
        var stateId = TipCadJsonString(tipJson, "stateId", "state_id") ?? "";
        var projectId = TipCadJsonString(tipJson, "projectId", "project_id") ?? esiProjectId;
        var linked = tipJson.TryGetProperty("linked", out var linkedEl)
            && linkedEl.ValueKind == JsonValueKind.True;
        var reused = tipJson.TryGetProperty("reused", out var reusedEl)
            && reusedEl.ValueKind == JsonValueKind.True;
        if (string.IsNullOrWhiteSpace(stateId))
            throw new HttpRequestException("tip CAD commit OK but missing state_id");

        return new TipCadCommitResult
        {
            StateId = stateId,
            ProjectId = projectId,
            Sha256 = blobHash,
            Filename = safeName,
            Linked = linked,
            Reused = reused,
        };
    }

    /// <summary>GET tip readiness - Rhino dedupe must not skip when web has no tip.</summary>
    public static async Task<TipCadReadinessResult?> GetTipCadReadinessAsync(
        string esiProjectId,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || !HasCadAuth)
            return null;
        if (string.IsNullOrWhiteSpace(esiProjectId)) return null;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        var token = CadRequestToken();
        if (token is null) return null;

        using var http = CreateAuthedHttp(appUrl!, token);
        using var resp = await http
            .GetAsync($"api/projects/{Uri.EscapeDataString(esiProjectId)}/ooo/tip-cad", ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return null;

        var json = await resp.Content.ReadFromJsonAsync<JsonElement>(JsonOptions, ct)
            .ConfigureAwait(false);
        var ready = (json.TryGetProperty("tipReady", out var r1) && r1.ValueKind == JsonValueKind.True)
            || (json.TryGetProperty("tip_ready", out var r2) && r2.ValueKind == JsonValueKind.True);
        return new TipCadReadinessResult
        {
            TipReady = ready,
            TipStateId = TipCadJsonString(json, "tipStateId", "tip_state_id"),
            TipFilename = TipCadJsonString(json, "tipFilename", "tip_filename"),
            Reason = TipCadJsonString(json, "reason"),
            ProjectId = TipCadJsonString(json, "projectId", "project_id") ?? esiProjectId,
        };
    }

    private static string? TipCadJsonString(JsonElement json, params string[] names)
    {
        foreach (var name in names)
        {
            if (json.TryGetProperty(name, out var el) && el.ValueKind == JsonValueKind.String)
            {
                var s = el.GetString()?.Trim();
                if (!string.IsNullOrWhiteSpace(s)) return s;
            }
        }
        return null;
    }

    private static string TrimErr(string? raw)
    {
        var s = (raw ?? "").Trim();
        if (s.Length > 160) s = s.Substring(0, 160);
        return s;
    }

    /// <summary>
    /// AWS S3 presigned URL (SigV4 in the query string). Never send an Authorization header
    /// to these; S3 answers 400 "Only one auth mechanism allowed".
    /// </summary>
    public static bool IsS3SignedUrl(string url)
        => !string.IsNullOrEmpty(url)
           && url.IndexOf("X-Amz-Signature=", StringComparison.OrdinalIgnoreCase) >= 0;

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
        string? hostTool = null,
        string? sheetKey = null,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || !HasCadAuth)
            throw new InvalidOperationException("Esi is not signed in, so this moment was not backed up.");
        var token = CadRequestToken();
        if (token is null)
            throw new InvalidOperationException("Esi has no auth token, so this moment was not backed up.");

        using var http = CreateAuthedHttp(appUrl, token);
        // Moments API requires ooo_vault_links (same gate as Seals).
        _ = await LinkVaultAsync(vaultId, label, ct).ConfigureAwait(false);
        if (string.IsNullOrWhiteSpace(ResolveEsiProjectId(vaultId)))
            throw new InvalidOperationException(LastLinkFailure ?? "vault not linked");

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
        if (!string.IsNullOrWhiteSpace(hostTool))
            body["host_tool"] = hostTool;
        if (!string.IsNullOrWhiteSpace(sheetKey))
        {
            body["sheet_key"] = sheetKey;
            body["filename"] = sheetKey;
        }
        var resp = await http.PostAsJsonAsync("api/ooo/chronicle/moments", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    /// <summary>Last Seal→Esi mirror failure for SoftSeal diagnostics.</summary>
    public static string? LastSealSyncFailure { get; set; }

    /// <summary>Upsert first-class Echo Seal on Esi (/echo/seals).</summary>
    public static void SyncSealFireAndForget(
        string vaultId,
        string tipRecordId,
        string timelineId,
        string name,
        string kind,
        string promise,
        string? sheetId,
        string? sheetPath,
        string? actor,
        string? pinStatus,
        string? coreMarkerId)
    {
        if (!IsConfigured) return;
        LastSealSyncFailure = null;
        _ = Task.Run(async () =>
        {
            try
            {
                await SyncSealAsync(
                        vaultId,
                        tipRecordId,
                        timelineId,
                        name,
                        kind,
                        promise,
                        sheetId,
                        sheetPath,
                        actor,
                        pinStatus,
                        coreMarkerId)
                    .ConfigureAwait(false);
            }
            catch (Exception ex)
            {
                // Seal mirror must not break modeling — SoftSeal reads LastSealSyncFailure.
                LastSealSyncFailure = ex.Message;
            }
        });
    }

    public static async Task SyncSealAsync(
        string vaultId,
        string tipRecordId,
        string timelineId,
        string name,
        string kind,
        string promise,
        string? sheetId,
        string? sheetPath,
        string? actor,
        string? pinStatus,
        string? coreMarkerId,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || !HasCadAuth)
        {
            LastSealSyncFailure = "not signed in to Esi (run Doud from /dood)";
            throw new InvalidOperationException(LastSealSyncFailure);
        }
        var token = CadRequestToken();
        if (token is null)
        {
            LastSealSyncFailure = "no Esi auth token";
            throw new InvalidOperationException(LastSealSyncFailure);
        }

        using var http = CreateAuthedHttp(appUrl, token);
        // Seals API requires ooo_vault_links; Link under lease before POST (race with Connect).
        var ensured = await LinkVaultAsync(vaultId, name, ct).ConfigureAwait(false);
        if (ensured is null && string.IsNullOrWhiteSpace(ResolveEsiProjectId(vaultId)))
        {
            LastSealSyncFailure = LastLinkFailure ?? "vault not linked";
            throw new InvalidOperationException(LastSealSyncFailure);
        }

        var body = new Dictionary<string, string?>
        {
            ["vault_id"] = vaultId,
            ["tip_record_id"] = tipRecordId,
            ["timeline_id"] = timelineId,
            ["name"] = name,
            ["kind"] = kind,
            ["promise"] = promise,
            ["sheet_id"] = sheetId,
            ["sheet_path"] = sheetPath,
            ["actor"] = actor,
            ["pin_status"] = pinStatus,
            ["core_marker_id"] = coreMarkerId,
        };
        var resp = await http.PostAsJsonAsync("api/ooo/seals", body, JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
            var msg = string.IsNullOrWhiteSpace(errBody)
                ? $"Seal sync HTTP {(int)resp.StatusCode}"
                : errBody.Trim();
            if (msg.Length > 180) msg = msg.Substring(0, 180);
            LastSealSyncFailure = msg;
            resp.EnsureSuccessStatusCode();
        }
    }

    /// <summary>List mirrored chronicle moments for a vault (survives Core wipes).</summary>
    public static async Task<EsiMomentDto[]> FetchMomentsAsync(
        string vaultId,
        string? timelineId = null,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || !HasCadAuth
            || string.IsNullOrWhiteSpace(vaultId))
            return Array.Empty<EsiMomentDto>();

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        var token = CadRequestToken();
        if (token is null) return Array.Empty<EsiMomentDto>();

        using var http = CreateAuthedHttp(appUrl!, token);
        var url = $"api/ooo/chronicle/moments?vault_id={Uri.EscapeDataString(vaultId)}";
        if (!string.IsNullOrWhiteSpace(timelineId))
            url += $"&timeline_id={Uri.EscapeDataString(timelineId)}";

        var resp = await http.GetAsync(url, ct).ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return Array.Empty<EsiMomentDto>();

        var payload = await resp.Content.ReadFromJsonAsync<EsiMomentsResponse>(JsonOptions, ct)
            .ConfigureAwait(false);
        return payload?.Moments ?? Array.Empty<EsiMomentDto>();
    }

    /// <summary>ORWD 2E — preview-only CAD next-move candidates for a linked Esi project.</summary>
    public static async Task<OrwdSuggestCandidateDto[]> FetchOrwdSuggestAsync(
        string esiProjectId,
        string? branch = null,
        string? hostTool = null,
        string? scope = null,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(esiProjectId))
            return Array.Empty<OrwdSuggestCandidateDto>();

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return Array.Empty<OrwdSuggestCandidateDto>();

        var tool = CadHostTool.Normalize(hostTool);
        using var http = CreateAuthedHttp(appUrl!, token!);
        var qs = tool != CadHostTool.Unknown
            ? $"tool={Uri.EscapeDataString(tool)}"
            : "";
        if (!string.IsNullOrWhiteSpace(branch))
            qs += (qs.Length > 0 ? "&" : "") + $"branch={Uri.EscapeDataString(branch)}";
        if (!string.IsNullOrWhiteSpace(scope))
            qs += (qs.Length > 0 ? "&" : "") + $"scope={Uri.EscapeDataString(scope)}";
        var url = $"api/projects/{Uri.EscapeDataString(esiProjectId)}/orwd/suggest"
            + (qs.Length > 0 ? $"?{qs}" : "");

        var resp = await http.GetAsync(url, ct).ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return Array.Empty<OrwdSuggestCandidateDto>();

        var payload = await resp.Content.ReadFromJsonAsync<OrwdSuggestResponseDto>(JsonOptions, ct)
            .ConfigureAwait(false);
        return payload?.Candidates ?? Array.Empty<OrwdSuggestCandidateDto>();
    }

    /// <summary>ORWD suggest with maturity + brief metadata for the History panel.</summary>
    public static async Task<OrwdSuggestBundle> FetchOrwdSuggestBundleAsync(
        string esiProjectId,
        string? branch = null,
        string? hostTool = null,
        string? scope = null,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(esiProjectId))
            return OrwdSuggestBundle.Empty;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return OrwdSuggestBundle.Empty;

        var tool = CadHostTool.Normalize(hostTool);
        using var http = CreateAuthedHttp(appUrl!, token!);
        var qs = tool != CadHostTool.Unknown
            ? $"tool={Uri.EscapeDataString(tool)}"
            : "";
        if (!string.IsNullOrWhiteSpace(branch))
            qs += (qs.Length > 0 ? "&" : "") + $"branch={Uri.EscapeDataString(branch)}";
        if (!string.IsNullOrWhiteSpace(scope))
            qs += (qs.Length > 0 ? "&" : "") + $"scope={Uri.EscapeDataString(scope)}";
        var url = $"api/projects/{Uri.EscapeDataString(esiProjectId)}/orwd/suggest"
            + (qs.Length > 0 ? $"?{qs}" : "");

        var resp = await http.GetAsync(url, ct).ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return OrwdSuggestBundle.Empty;

        var payload = await resp.Content.ReadFromJsonAsync<OrwdSuggestResponseDto>(JsonOptions, ct)
            .ConfigureAwait(false);
        if (payload is null) return OrwdSuggestBundle.Empty;

        return new OrwdSuggestBundle
        {
            Candidates = payload.Candidates ?? Array.Empty<OrwdSuggestCandidateDto>(),
            LearningPhase = payload.LearningPhase,
            OnboardingHint = payload.OnboardingHint,
            HelpMode = payload.HelpMode,
            ActiveScope = payload.ActiveScope,
        };
    }

    public sealed class OrwdSuggestBundle
    {
        public static OrwdSuggestBundle Empty { get; } = new OrwdSuggestBundle
        {
            Candidates = Array.Empty<OrwdSuggestCandidateDto>(),
        };

        public OrwdSuggestCandidateDto[] Candidates { get; set; } = Array.Empty<OrwdSuggestCandidateDto>();
        public string? LearningPhase { get; set; }
        public string? OnboardingHint { get; set; }
        public string? HelpMode { get; set; }
        public string? ActiveScope { get; set; }
    }

    public sealed class OrwdSuggestCandidateDto
    {
        [JsonPropertyName("id")] public string Id { get; set; } = "";
        [JsonPropertyName("label")] public string Label { get; set; } = "";
        [JsonPropertyName("rationale")] public string? Rationale { get; set; }
        [JsonPropertyName("evidence_record_ids")] public string[]? EvidenceRecordIds { get; set; }
        [JsonPropertyName("source")] public string? Source { get; set; }
        [JsonPropertyName("preview_only")] public bool PreviewOnly { get; set; } = true;
        [JsonPropertyName("apply_as")] public string? ApplyAs { get; set; }
        [JsonPropertyName("geometry_ready")] public bool? GeometryReady { get; set; }
        [JsonPropertyName("tool")] public string? Tool { get; set; }
        [JsonPropertyName("proposed_change_class")] public string? ProposedChangeClass { get; set; }
        [JsonPropertyName("channels")] public string[]? Channels { get; set; }
        [JsonPropertyName("preview_hint")] public string? PreviewHint { get; set; }
        [JsonPropertyName("pattern_probability")] public double? PatternProbability { get; set; }
        [JsonPropertyName("preview_url")] public string? PreviewUrl { get; set; }
    }

    private sealed class OrwdSuggestResponseDto
    {
        [JsonPropertyName("candidates")] public OrwdSuggestCandidateDto[]? Candidates { get; set; }
        [JsonPropertyName("learning_lane")] public string? LearningLane { get; set; }
        [JsonPropertyName("learning_phase")] public string? LearningPhase { get; set; }
        [JsonPropertyName("onboarding_hint")] public string? OnboardingHint { get; set; }
        [JsonPropertyName("help_mode")] public string? HelpMode { get; set; }
        [JsonPropertyName("active_scope")] public string? ActiveScope { get; set; }
    }

    public sealed class OrwdBriefDto
    {
        [JsonPropertyName("brief")] public OrwdBriefBodyDto? Brief { get; set; }
    }

    public sealed class OrwdBriefBodyDto
    {
        [JsonPropertyName("intent_text")] public string? IntentText { get; set; }
        [JsonPropertyName("help_mode")] public string? HelpMode { get; set; }
        [JsonPropertyName("learning_phase")] public string? LearningPhase { get; set; }
        [JsonPropertyName("onboarding_hint")] public string? OnboardingHint { get; set; }
        [JsonPropertyName("scope_tags")] public string[]? ScopeTags { get; set; }
    }

    public static async Task<OrwdBriefBodyDto?> FetchOrwdBriefAsync(
        string esiProjectId,
        string? scope = null,
        string? hostTool = null,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(esiProjectId))
            return null;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return null;

        var tool = CadHostTool.Normalize(hostTool);
        var qsParts = new List<string>();
        if (tool != CadHostTool.Unknown)
            qsParts.Add($"tool={Uri.EscapeDataString(tool)}");
        if (!string.IsNullOrWhiteSpace(scope))
            qsParts.Add($"scope={Uri.EscapeDataString(scope)}");
        var qs = qsParts.Count > 0 ? "?" + string.Join("&", qsParts) : "";

        using var http = CreateAuthedHttp(appUrl!, token!);
        var resp = await http.GetAsync($"api/projects/{Uri.EscapeDataString(esiProjectId)}/orwd/brief{qs}", ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode) return null;

        var payload = await resp.Content.ReadFromJsonAsync<OrwdBriefDto>(JsonOptions, ct).ConfigureAwait(false);
        return payload?.Brief;
    }

    public static async Task<bool> SaveOrwdBriefAsync(
        string esiProjectId,
        string intentText,
        string? hostTool = null,
        string? helpMode = null,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(esiProjectId) || string.IsNullOrWhiteSpace(intentText))
            return false;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return false;

        var body = new Dictionary<string, object?>
        {
            ["intent_text"] = intentText.Trim(),
            ["host_tool"] = CadHostTool.Normalize(hostTool),
            ["lane_key"] = "model",
        };
        if (!string.IsNullOrWhiteSpace(helpMode))
            body["help_mode"] = helpMode;

        using var http = CreateAuthedHttp(appUrl!, token!);
        var resp = await http.PutAsJsonAsync(
            $"api/projects/{Uri.EscapeDataString(esiProjectId)}/orwd/brief",
            body,
            JsonOptions,
            ct).ConfigureAwait(false);
        return resp.IsSuccessStatusCode;
    }

    /// <summary>
    /// Record Accept (right direction) or Reject (wrong direction) for ORWD training.
    /// </summary>
    public static async Task<bool> PostOrwdFeedbackAsync(
        string esiProjectId,
        string candidateId,
        string outcome,
        string[]? evidenceRecordIds = null,
        string? prevRecordId = null,
        string? label = null,
        string? applyAs = null,
        string? tool = null,
        CancellationToken ct = default)
    {
        var token = AccessToken;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(esiProjectId) || string.IsNullOrWhiteSpace(candidateId)
            || string.IsNullOrWhiteSpace(outcome))
            return false;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return false;

        var body = new Dictionary<string, object?>
        {
            ["candidate_id"] = candidateId.Trim(),
            ["outcome"] = outcome.Trim().ToLowerInvariant(),
            ["evidence_record_ids"] = evidenceRecordIds ?? Array.Empty<string>(),
            ["prev_record_id"] = prevRecordId,
            ["label"] = label,
            ["apply_as"] = applyAs,
            ["tool"] = CadHostTool.Normalize(tool),
        };

        using var http = CreateAuthedHttp(appUrl!, token!);
        var resp = await http.PostAsJsonAsync(
            $"api/projects/{Uri.EscapeDataString(esiProjectId)}/orwd/feedback",
            body,
            JsonOptions,
            ct).ConfigureAwait(false);
        return resp.IsSuccessStatusCode;
    }

    public sealed class EsiMomentDto
    {
        [JsonPropertyName("record_id")] public string RecordId { get; set; } = "";
        [JsonPropertyName("timeline_id")] public string TimelineId { get; set; } = "tl_main";
        [JsonPropertyName("label")] public string? Label { get; set; }
        [JsonPropertyName("actor")] public string? Actor { get; set; }
        [JsonPropertyName("command")] public string? Command { get; set; }
        [JsonPropertyName("branch_label")] public string? BranchLabel { get; set; }
        [JsonPropertyName("recorded_at")] public string? RecordedAt { get; set; }
    }

    private sealed class EsiMomentsResponse
    {
        [JsonPropertyName("moments")] public EsiMomentDto[]? Moments { get; set; }
    }

    public static void EmitDisconnect()
    {
        EmitFireAndForget("connect.disconnected");
    }

    public sealed class OooSessionResponse
    {
        [JsonPropertyName("ready")]
        public bool Ready { get; set; }

        /// <summary>Auth user id for this session (GoTrue ticket and/or device lease).</summary>
        [JsonPropertyName("user_id")]
        public string? UserId { get; set; }

        [JsonPropertyName("actor_handle")]
        public string? ActorHandle { get; set; }

        [JsonPropertyName("block_reason")]
        public string? BlockReason { get; set; }

        [JsonPropertyName("ooo_endpoint")]
        public string OooEndpoint { get; set; } = "";

        /// <summary>Short-lived bearer token the hosted Core requires (paid beta).</summary>
        [JsonPropertyName("core_token")]
        public string? CoreToken { get; set; }

        [JsonPropertyName("linked_vaults")]
        public LinkedVaultPayload[]? LinkedVaults { get; set; }

        [JsonPropertyName("mist")]
        public MistSessionPayload? Mist { get; set; }

        [JsonPropertyName("subscription")]
        public SubscriptionPayload? Subscription { get; set; }

        [JsonPropertyName("default_host_model_id")]
        public string? DefaultHostModelId { get; set; }

        [JsonPropertyName("active_host_model_id")]
        public string? ActiveHostModelId { get; set; }

        [JsonPropertyName("host_models")]
        public OooHostModelDto[]? HostModels { get; set; }

        [JsonPropertyName("capabilities")]
        public OooCapabilitiesDto? Capabilities { get; set; }
    }

    public sealed class MistSessionPayload
    {
        /// <summary>
        /// Staff plan historically sent Number.MAX_SAFE_INTEGER; clamp so Int32 deserialize never throws.
        /// </summary>
        [JsonPropertyName("max_collaborators")]
        [JsonConverter(typeof(ClampedInt32JsonConverter))]
        public int MaxCollaborators { get; set; }

        [JsonPropertyName("live_mutators_max")]
        [JsonConverter(typeof(ClampedInt32JsonConverter))]
        public int LiveMutatorsMax { get; set; }

        [JsonPropertyName("live_enabled")]
        public bool LiveEnabled { get; set; }

        [JsonPropertyName("vault_grants")]
        public MistVaultGrantPayload[]? VaultGrants { get; set; }
    }

    /// <summary>Accepts int / long / double / numeric string; clamps into Int32 (null → 0).</summary>
    public sealed class ClampedInt32JsonConverter : JsonConverter<int>
    {
        public override int Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            switch (reader.TokenType)
            {
                case JsonTokenType.Null:
                    return 0;
                case JsonTokenType.Number:
                    if (reader.TryGetInt32(out var i32)) return i32;
                    if (reader.TryGetInt64(out var i64))
                    {
                        if (i64 >= int.MaxValue) return int.MaxValue;
                        if (i64 <= int.MinValue) return int.MinValue;
                        return (int)i64;
                    }
                    if (reader.TryGetDouble(out var d))
                    {
                        if (double.IsNaN(d) || double.IsInfinity(d)) return 0;
                        if (d >= int.MaxValue) return int.MaxValue;
                        if (d <= int.MinValue) return int.MinValue;
                        return (int)d;
                    }
                    return 0;
                case JsonTokenType.String:
                    {
                        var s = reader.GetString();
                        if (string.IsNullOrWhiteSpace(s)) return 0;
                        if (int.TryParse(s, out var parsed)) return parsed;
                        if (long.TryParse(s, out var parsed64))
                        {
                            if (parsed64 >= int.MaxValue) return int.MaxValue;
                            if (parsed64 <= int.MinValue) return int.MinValue;
                            return (int)parsed64;
                        }
                        return 0;
                    }
                default:
                    reader.Skip();
                    return 0;
            }
        }

        public override void Write(Utf8JsonWriter writer, int value, JsonSerializerOptions options)
            => writer.WriteNumberValue(value);
    }

    public sealed class LinkedVaultPayload
    {
        [JsonPropertyName("vault_id")]
        public string VaultId { get; set; } = "";

        [JsonPropertyName("esi_project_id")]
        public string EsiProjectId { get; set; } = "";

        [JsonPropertyName("esi_project_url")]
        public string EsiProjectUrl { get; set; } = "";

        /// <summary>Human vault title from Esi (filename stem / project name).</summary>
        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("membership_role")]
        public string? MembershipRole { get; set; }

        [JsonPropertyName("working_branch")]
        public string? WorkingBranch { get; set; }

        [JsonPropertyName("timeline_id")]
        public string? TimelineId { get; set; }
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

    public static Task<ConnectGateResult> EnsureConnectAllowedAsync(
        CancellationToken ct = default,
        bool forceFresh = false)
    {
        // History vault fetch, SessionTest, and OooConnect used to each hit /session + refresh
        // and fight the named mutex ("busy" / false "expired"). Join one in-flight gate.
        lock (ConnectGateFlightLock)
        {
            if (!forceFresh && _connectGateInFlight is { IsCompleted: false })
                return _connectGateInFlight;

            var started = EnsureConnectAllowedCoreAsync(ct);
            _connectGateInFlight = started;
            _ = started.ContinueWith(
                _ =>
                {
                    lock (ConnectGateFlightLock)
                    {
                        if (ReferenceEquals(_connectGateInFlight, started))
                            _connectGateInFlight = null;
                    }
                },
                TaskScheduler.Default);
            return started;
        }
    }

    private static async Task<ConnectGateResult> EnsureConnectAllowedCoreAsync(CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl))
            return new ConnectGateResult { Ok = true };

        var token = AccessToken;
        var hasLease = HasDeviceLease;
        if (string.IsNullOrWhiteSpace(token) && !hasLease)
        {
            return new ConnectGateResult
            {
                Ok = false,
                Message =
                    "Esi sign-in required. Open Esi -> /dood to download Doud and authorize this PC, "
                    + $"or save config to {ConfigFilePath()}",
            };
        }

        // Lease remints Core without rotating GoTrue. Only refresh the website JWT
        // when this PC has no AWS device lease yet (first link / Setup).
        if (!hasLease
            && !string.IsNullOrWhiteSpace(token)
            && TokenExpiresWithin(token, TimeSpan.FromMinutes(10)))
            await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);

        token = AccessToken ?? token ?? "";
        // Expired JWT + lease: send the permit only so getCurrentUser skips GoTrue.
        var sessionToken = token;
        if (hasLease
            && (string.IsNullOrWhiteSpace(sessionToken)
                || TokenExpiresWithin(sessionToken, TimeSpan.Zero)))
            sessionToken = "";

        try
        {
            var sessionResult = await FetchSessionAsync(appUrl, sessionToken, ct).ConfigureAwait(false);
            if (sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized
                && hasLease
                && !string.IsNullOrWhiteSpace(sessionToken))
            {
                var leaseOnly = await FetchSessionAsync(appUrl, "", ct).ConfigureAwait(false);
                if (leaseOnly.Ok) sessionResult = leaseOnly;
            }
            if (sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized && hasLease)
            {
                // Server rejected this permit (revoked or unknown). Fall back to GoTrue.
                ClearDeviceLease();
                hasLease = false;
            }
            if (sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized)
            {
                if (await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false))
                {
                    token = AccessToken!;
                    sessionResult = await FetchSessionAsync(appUrl, token, ct).ConfigureAwait(false);
                }
            }

            // Desk/Setup/other Rhino may have rotated tokens while we failed: adopt disk once.
            if (sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized)
            {
                var diskTok = TryLoadConfig()?.AccessToken?.Trim();
                if (!string.IsNullOrWhiteSpace(diskTok)
                    && !string.Equals(diskTok, token, StringComparison.Ordinal))
                {
                    AccessToken = diskTok;
                    token = diskTok;
                    sessionResult = await FetchSessionAsync(appUrl, token, ct).ConfigureAwait(false);
                }
            }

            // History vault fetch can hold the refresh mutex; wait and retry instead of
            // a false "expired" / "busy" that asks for Echo Setup.
            for (var retry = 0;
                 retry < 3 && sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized;
                 retry++)
            {
                try { await Task.Delay(800 * (retry + 1), ct).ConfigureAwait(false); }
                catch (OperationCanceledException) { break; }

                if (await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false)
                    && !string.IsNullOrWhiteSpace(AccessToken))
                {
                    token = AccessToken!;
                    sessionResult = await FetchSessionAsync(appUrl, token, ct).ConfigureAwait(false);
                    continue;
                }

                var laterDisk = TryLoadConfig()?.AccessToken?.Trim();
                if (string.IsNullOrWhiteSpace(laterDisk)
                    || string.Equals(laterDisk, token, StringComparison.Ordinal))
                    continue;
                AccessToken = laterDisk;
                token = laterDisk;
                sessionResult = await FetchSessionAsync(appUrl, token, ct).ConfigureAwait(false);
            }

            if (sessionResult.StatusCode == System.Net.HttpStatusCode.Unauthorized)
            {
                var doodUrl = appUrl.TrimEnd('/') + "/dood";
                var failure = LastRefreshFailure ?? "";
                var transient = failure is "refresh_network"
                    or "refresh_lock_timeout"
                    or "refresh_timeout"
                    or "persist_failed"
                    or "refresh_empty_token"
                    || failure.StartsWith("refresh_http_", StringComparison.Ordinal);
                var msg = failure switch
                {
                    "missing_refresh_token" =>
                        "Esi auth missing refreshToken in ~/.esi/config.json. "
                        + "Open Esi -> /dood, download Doud while signed in, and double-click it ("
                        + doodUrl + "). Geometry stays in the file.",
                    "persist_failed" =>
                        "Esi signed in but could not save keys to ~/.esi. Retry Connect (dc). Doud setup only if it keeps failing.",
                    "refresh_token_already_used" =>
                        "Esi refresh token was already used (another Esi client rotated it). "
                        + "Retry Connect (dc) once. If it still fails, open Esi -> /dood, download Doud once ("
                        + doodUrl + "). Then Connect (dc) resumes History on this .3dm.",
                    "refresh_lock_timeout" =>
                        "Esi sign-in was busy (another Doud app refreshing). Retry Connect (dc) - no Setup needed.",
                    "refresh_timeout" or "refresh_network" =>
                        "Could not renew Esi sign-in briefly. Retry Connect (dc) - no Doud reinstall needed.",
                    "refresh_empty_token" =>
                        "Esi renew returned an empty token. Retry Connect (dc) - no Doud reinstall unless it keeps failing.",
                    "refresh_failed" =>
                        "Esi website sign-in could not renew (GoTrue refresh rejected). "
                        + "If this PC has no AWS device lease yet, open Esi -> /dood, run Doud once ("
                        + doodUrl + "). After that, Rhino remints from the lease and stays signed in.",
                    _ when failure.StartsWith("refresh_http_", StringComparison.Ordinal) =>
                        "Could not renew Esi sign-in (" + failure + "). Retry Connect (dc). "
                        + "Doud setup only if retries keep failing (" + doodUrl + ").",
                    _ =>
                        "Esi session expired. Retry Connect (dc) first (silent renew). "
                        + "Only if that fails: open Esi -> /dood, download Doud again ("
                        + doodUrl + "). Geometry stays; Connect (dc) resumes History after re-auth.",
                };
                return new ConnectGateResult
                {
                    Ok = false,
                    // Transient refresh blips must not hard-deny / disconnect the sheet.
                    AccessDenied = !transient,
                    Message = msg,
                };
            }

            if (!sessionResult.Ok || sessionResult.Session is null)
                return new ConnectGateResult { Ok = false, Message = "Esi returned an empty session." };

            var session = sessionResult.Session;
            HostModelSelection.ApplyFromSession(session);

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

            PersistOooEndpoint(endpoint);
            await IssueDeviceLeaseIfNeededAsync(appUrl, token, ct).ConfigureAwait(false);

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

    private sealed class SessionFetchResult
    {
        public bool Ok { get; set; }
        public System.Net.HttpStatusCode StatusCode { get; set; }
        public OooSessionResponse? Session { get; set; }
    }

    private static async Task<SessionFetchResult> FetchSessionAsync(
        string appUrl,
        string token,
        CancellationToken ct)
    {
        // Do not send x-ooo-host-model: resolve account server pref → cookie → default.
        using var http = CreateAuthedHttp(appUrl, token, includeHostModelHeader: false);
        var resp = await http.GetAsync("api/ooo/session", ct).ConfigureAwait(false);
        OooSessionResponse? session = null;
        if (resp.IsSuccessStatusCode)
        {
            session = await resp.Content.ReadFromJsonAsync<OooSessionResponse>(JsonOptions, ct)
                .ConfigureAwait(false);
            CacheLinkedVaults(session?.LinkedVaults);
            MistVaultRoles.CacheSessionMist(session?.Mist);
        }

        return new SessionFetchResult
        {
            Ok = resp.IsSuccessStatusCode,
            StatusCode = resp.StatusCode,
            Session = session,
        };
    }

    /// <summary>
    /// Re-apply account host model from Esi session (no local header override).
    /// Call on History refresh / periodic sync so Web↔Desk↔Rhino stay aligned.
    /// Retries a pending CAD selection PUT so Solo Echo is not lost to Pair default.
    /// </summary>
    public static async Task<bool> RefreshHostModelFromAccountAsync(CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token))
            return false;

        if (TokenExpiresWithin(token, TimeSpan.FromMinutes(10)))
            await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken ?? token;
        if (string.IsNullOrWhiteSpace(token)) return false;

        try
        {
            var pending = HostModelSelection.PendingAccountModelId;
            if (!string.IsNullOrWhiteSpace(pending))
                await PutHostModelAsync(pending!, ct).ConfigureAwait(false);

            var sessionResult = await FetchSessionAsync(appUrl!, token!, ct).ConfigureAwait(false);
            if (!sessionResult.Ok || sessionResult.Session is null) return false;
            HostModelSelection.ApplyFromSession(sessionResult.Session);
            return true;
        }
        catch
        {
            return false;
        }
    }

    public static void EmitFireAndForget(string eventName, Dictionary<string, object>? props = null)
    {
        if (!IsConfigured) return;
        if (CadRequestToken() is null) return;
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

    /// <summary>
    /// Optional: page ESI team (Ops todo + email) when Core is down/up. Deduped server-side.
    /// Prefer ESI JS cron for production paging; Rhino no longer calls this on health poll.
    /// Works while Core is down as long as Esi web + JWT are reachable.
    /// </summary>
    public static void ReportCoreHealthFireAndForget(string status, string endpoint, string? detail = null)
    {
        if (!IsConfigured) return;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return;
        var appUrl = AppUrl;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(endpoint)) return;

        _ = Task.Run(async () =>
        {
            try
            {
                using var http = CreateAuthedHttp(appUrl!, token!);
                var body = new Dictionary<string, object?>
                {
                    ["status"] = status,
                    ["endpoint"] = endpoint.TrimEnd('/'),
                    ["detail"] = detail,
                    ["connector"] = "rhino",
                };
                var resp = await http
                    .PostAsJsonAsync("api/ooo/core-health/report", body, JsonOptions)
                    .ConfigureAwait(false);
                // Best-effort; 4xx on unknown endpoint is fine (local Core).
                _ = resp;
            }
            catch
            {
                // team alert must not break modeling
            }
        });
    }

    public static async Task EmitAsync(
        string eventName,
        Dictionary<string, object>? props = null,
        CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        var token = CadRequestToken();
        if (token is null || string.IsNullOrWhiteSpace(appUrl)) return;

        using var http = CreateAuthedHttp(appUrl, token);
        var propsOut = props is not null
            ? new Dictionary<string, object>(props)
            : new Dictionary<string, object>();
        if (!propsOut.ContainsKey("host_model_id"))
            propsOut["host_model_id"] = HostModelSelection.ActiveModelId;
        var body = new Dictionary<string, object?>
        {
            ["event"] = eventName,
            ["connector"] = "rhino",
            ["props"] = propsOut,
        };

        var resp = await http
            .PostAsJsonAsync("api/analytics/events", body, JsonOptions, ct)
            .ConfigureAwait(false);
        resp.EnsureSuccessStatusCode();
    }

    private static HttpClient CreateAuthedHttp(
        string appUrl,
        string token,
        bool includeHostModelHeader = true)
    {
        var http = new HttpClient
        {
            BaseAddress = new Uri(NormalizeBaseUrl(appUrl)! + "/"),
            Timeout = TimeSpan.FromSeconds(20),
        };
        if (!string.IsNullOrWhiteSpace(token))
            http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var lease = DeviceLeaseToken;
        if (!string.IsNullOrWhiteSpace(lease))
            http.DefaultRequestHeaders.TryAddWithoutValidation("x-echo-device-lease", lease);
        if (includeHostModelHeader)
        {
            var preferred = HostModelSelection.PreferredHeaderModelId();
            if (!string.IsNullOrWhiteSpace(preferred))
                http.DefaultRequestHeaders.TryAddWithoutValidation("x-ooo-host-model", preferred);
        }

        var localProducts = LocalOooProducts.DetectCsv();
        if (!string.IsNullOrWhiteSpace(localProducts))
            http.DefaultRequestHeaders.TryAddWithoutValidation("x-ooo-local-products", localProducts);

        return http;
    }

    private sealed class DeviceLeaseIssueResponse
    {
        [JsonPropertyName("lease_id")]
        public string? LeaseId { get; set; }

        [JsonPropertyName("lease_token")]
        public string? LeaseToken { get; set; }

        [JsonPropertyName("expires_at")]
        public string? ExpiresAt { get; set; }
    }

    /// <summary>First successful session mints the AWS parking permit. Later remints skip GoTrue
    /// unless a live GoTrue ticket claims a different account (Law 8 PC re-claim).</summary>
    private static async Task IssueDeviceLeaseIfNeededAsync(
        string appUrl,
        string token,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(appUrl)) return;

        var ticketSub = TryJwtSubject(token);
        var hasLiveTicket = !string.IsNullOrWhiteSpace(ticketSub)
            && !string.IsNullOrWhiteSpace(token)
            && !TokenExpiresWithin(token, TimeSpan.Zero);

        if (HasDeviceLease && !hasLiveTicket) return;

        if (HasDeviceLease && hasLiveTicket)
        {
            try
            {
                // Lease-only session: who does the parking permit currently belong to?
                var leaseSession = await FetchSessionAsync(appUrl, "", ct).ConfigureAwait(false);
                var leaseUser = leaseSession.Session?.UserId?.Trim();
                if (!string.IsNullOrWhiteSpace(leaseUser)
                    && string.Equals(leaseUser, ticketSub, StringComparison.OrdinalIgnoreCase))
                    return;
                // Ticket differs from permit: fall through and reissue for the signed-in account.
            }
            catch
            {
                return;
            }
        }

        if (!hasLiveTicket) return;
        try
        {
            var deviceId = EnsureDeviceId();
            using var http = CreateAuthedHttp(appUrl, token!, includeHostModelHeader: false);
            var resp = await http
                .PostAsJsonAsync(
                    "api/echo/device-lease",
                    new { device_id = deviceId },
                    JsonOptions,
                    ct)
                .ConfigureAwait(false);
            if (!resp.IsSuccessStatusCode) return;
            var body = await resp.Content
                .ReadFromJsonAsync<DeviceLeaseIssueResponse>(JsonOptions, ct)
                .ConfigureAwait(false);
            if (string.IsNullOrWhiteSpace(body?.LeaseToken)) return;
            PersistDeviceFields(deviceId, body!.LeaseToken, body.ExpiresAt);
        }
        catch
        {
            // Lease is optional until the table is on AWS; GoTrue path still works.
        }
    }

    private static string? TryJwtSubject(string? jwt)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(jwt)) return null;
            var parts = jwt.Split('.');
            if (parts.Length < 2) return null;
            var payload = parts[1].Replace('-', '+').Replace('_', '/');
            switch (payload.Length % 4)
            {
                case 2: payload += "=="; break;
                case 3: payload += "="; break;
            }
            using var doc = JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(payload)));
            if (!doc.RootElement.TryGetProperty("sub", out var sub)) return null;
            var id = sub.GetString()?.Trim();
            return string.IsNullOrWhiteSpace(id) ? null : id;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>Persist preferred host model on Esi account (user_preferences) + cookie mirror.</summary>
    public static void PutHostModelFireAndForget(string modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId) || !IsConfigured) return;
        var appUrl = AppUrl;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await PutHostModelAsync(modelId).ConfigureAwait(false);
            }
            catch
            {
                // preference file already written locally; pending sync retries on SoftPoll
            }
        });
    }

    public static async Task<bool> PutHostModelAsync(string modelId, CancellationToken ct = default)
    {
        var appUrl = AppUrl;
        var token = AccessToken;
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(token)
            || string.IsNullOrWhiteSpace(modelId))
            return false;

        await TryRefreshAccessTokenAsync(ct).ConfigureAwait(false);
        token = AccessToken;
        if (string.IsNullOrWhiteSpace(token)) return false;

        using var http = CreateAuthedHttp(appUrl!, token!);
        var resp = await http
            .PutAsJsonAsync("api/ooo/host-model", new { model_id = modelId }, JsonOptions, ct)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
            return false;

        // Only clear pending when the account actually persisted this id (not Pair default).
        try
        {
            var body = await resp.Content
                .ReadFromJsonAsync<HostModelPutResponse>(JsonOptions, ct)
                .ConfigureAwait(false);
            var active = body?.ActiveHostModelId?.Trim();
            if (!string.IsNullOrWhiteSpace(active)
                && string.Equals(active, modelId, StringComparison.OrdinalIgnoreCase))
            {
                HostModelSelection.MarkAccountSyncAcked(modelId);
                return true;
            }
        }
        catch
        {
            // fall through — keep pending so SoftPoll retries
        }

        return false;
    }

    private sealed class HostModelPutResponse
    {
        [JsonPropertyName("active_host_model_id")]
        public string? ActiveHostModelId { get; set; }
    }

    private static string? NormalizeBaseUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        return url.Trim().TrimEnd('/');
    }
}
