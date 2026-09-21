using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// In-app Dood updates: check Esi version, download zip, stage files, finish on Rhino restart.
/// Commands: DoodVersion (dv), DoodCheckUpdates (dcU), DoodUpdate (du).
/// </summary>
internal static class DoodUpdateService
{
    private static readonly object Gate = new();
    private static string? _availableVersion;
    private static string? _bubbleMessage;
    private static int _checkInFlight;

    public static string? AvailableVersion
    {
        get { lock (Gate) return _availableVersion; }
    }

    public static string? BubbleMessage
    {
        get { lock (Gate) return _bubbleMessage; }
    }

    public static string InstalledVersion => OooPluginInfo.EchoSetupVersion;

    public static string InstallDirectory()
    {
        // Prefer the folder Rhino actually loaded from (legacy "Ooo Echo (...)" vs "Dood (...)").
        try
        {
            var asm = SafeAssemblyPath();
            if (!string.IsNullOrWhiteSpace(asm))
            {
                var dir = Path.GetDirectoryName(asm);
                if (!string.IsNullOrWhiteSpace(dir) && Directory.Exists(dir))
                    return dir!;
            }
        }
        catch
        {
            // fall through
        }

        var major = RhinoApp.ExeVersion; // 7 or 8
        if (major < 7) major = 8;
        var guid = OooRhinoPlugin.Instance?.Id.ToString("D")
                   ?? "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b";
        return Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            "McNeel",
            "Rhinoceros",
            $"{major}.0",
            "Plug-ins",
            $"Dood ({guid})");
    }

    public static string StagingDirectory() =>
        Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".esi",
            "dood-update");

    public static void ClearBubble()
    {
        lock (Gate)
        {
            _availableVersion = null;
            _bubbleMessage = null;
        }
        HistoryPanelHost.ShowUpdateBubble(null);
    }

    public static void SetBubble(string? version, string message)
    {
        lock (Gate)
        {
            _availableVersion = version;
            _bubbleMessage = message;
        }
        HistoryPanelHost.ShowUpdateBubble(message);
    }

    /// <summary>Quiet background probe after load / panel open.</summary>
    public static void CheckInBackground(bool announceBubble = true)
    {
        if (Interlocked.CompareExchange(ref _checkInFlight, 1, 0) != 0)
            return;

        _ = Task.Run(async () =>
        {
            try
            {
                var result = await ProbeAsync().ConfigureAwait(false);
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (result.UpdateAvailable && announceBubble)
                    {
                        SetBubble(
                            result.RemoteVersion,
                            $"Dood v{result.RemoteVersion} ready · click to update (du)");
                    }
                    else if (!result.UpdateAvailable)
                    {
                        ClearBubble();
                    }
                }));
            }
            catch
            {
                // Quiet: network optional.
            }
            finally
            {
                Interlocked.Exchange(ref _checkInFlight, 0);
            }
        });
    }

    public static async Task<ProbeResult> ProbeAsync(CancellationToken ct = default)
    {
        var local = InstalledVersion;

        // Advertise the downloadable .rhp stamp (plugin_marker_version), not DoodSetup
        // version alone — a setup-only bump used to loop "vX+1 ready" forever (du).
        var remote = await FetchRemotePluginVersionAsync("/api/rhino/setup/version", ct).ConfigureAwait(false)
                     ?? await FetchRemotePluginVersionAsync("/api/ooo/setup/version", ct).ConfigureAwait(false);

        // Local staged build (dev / copied ~/.esi) can be ahead of ESI publish.
        var staged = FindNewerLocalBundle(local);

        var best = remote;
        var fromLocal = false;
        if (!string.IsNullOrWhiteSpace(staged.Version)
            && IsNewer(staged.Version!, best ?? local))
        {
            best = staged.Version;
            fromLocal = true;
        }

        var update = !string.IsNullOrWhiteSpace(best) && IsNewer(best!, local);
        return new ProbeResult
        {
            LocalVersion = local,
            RemoteVersion = best,
            UpdateAvailable = update,
            FromLocalStaging = fromLocal && update,
            StagingPath = staged.Dir,
        };
    }

    public static string PrintVersionLine()
    {
        var path = SafeAssemblyPath();
        return string.IsNullOrWhiteSpace(path)
            ? $"Dood v{InstalledVersion}"
            : $"Dood v{InstalledVersion} · {path}";
    }

    public static async Task<UpdateResult> UpdateAsync(CancellationToken ct = default)
    {
        var probe = await ProbeAsync(ct).ConfigureAwait(false);
        if (!probe.UpdateAvailable || string.IsNullOrWhiteSpace(probe.RemoteVersion))
        {
            var remoteHint = string.IsNullOrWhiteSpace(probe.RemoteVersion)
                ? "Esi did not advertise a newer build yet."
                : $"Esi reports v{probe.RemoteVersion}.";
            return new UpdateResult
            {
                Ok = true,
                AlreadyCurrent = true,
                Message = $"Dood is current (v{InstalledVersion}). {remoteHint}",
            };
        }

        var targetVersion = probe.RemoteVersion!;
        var stageRoot = StagingDirectory();
        Directory.CreateDirectory(stageRoot);
        var bundleDir = Path.Combine(stageRoot, targetVersion);
        try
        {
            if (Directory.Exists(bundleDir))
                Directory.Delete(bundleDir, true);
        }
        catch
        {
            // reuse
        }
        Directory.CreateDirectory(bundleDir);

        if (probe.FromLocalStaging
            && !string.IsNullOrWhiteSpace(probe.StagingPath)
            && Directory.Exists(probe.StagingPath))
        {
            CopyBundle(probe.StagingPath!, bundleDir);
        }
        else
        {
            var download = await DownloadBundleAsync(bundleDir, targetVersion, ct).ConfigureAwait(false);
            if (!download.Ok)
                return download;
        }

        var rhp = Path.Combine(bundleDir, "Ooo.Rhino.rhp");
        var client = Path.Combine(bundleDir, "Ooo.Client.dll");
        if (!File.Exists(rhp) || !File.Exists(client))
        {
            return new UpdateResult
            {
                Ok = false,
                Message = "Update package incomplete (missing Ooo.Rhino.rhp or Ooo.Client.dll).",
            };
        }

        // Refuse to install a stale zip that still carries an older UTF-16 marker.
        var packageMarker = ReadMarkerVersion(rhp);
        if (string.IsNullOrWhiteSpace(packageMarker)
            || !IsNewer(packageMarker!, InstalledVersion))
        {
            return new UpdateResult
            {
                Ok = false,
                Message =
                    $"Published package is stale (zip marker v{packageMarker ?? "unknown"}, "
                    + $"want > v{InstalledVersion}). Wait for rhino-beta rebuild, then run du again.",
            };
        }

        var installDir = InstallDirectory();
        Directory.CreateDirectory(installDir);

        // Also refresh ~/.esi copies used by some loaders.
        var esiHome = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".esi");
        Directory.CreateDirectory(esiHome);
        TryCopy(rhp, Path.Combine(esiHome, "Ooo.Rhino.rhp"));
        TryCopy(client, Path.Combine(esiHome, "Ooo.Client.dll"));

        var copiedLive = TryCopy(rhp, Path.Combine(installDir, "Ooo.Rhino.rhp"))
                         && TryCopy(client, Path.Combine(installDir, "Ooo.Client.dll"));

        if (copiedLive)
        {
            SetBubble(null, $"Dood v{packageMarker} installed · restart Rhino to load it");
            return new UpdateResult
            {
                Ok = true,
                Message =
                    $"Dood v{packageMarker} installed. Restart Rhino to load it "
                    + "(type Exit, then reopen).",
                NeedsRestart = true,
                Version = packageMarker,
            };
        }

        // Locked by this Rhino process: finish after exit.
        ScheduleReplaceAfterExit(bundleDir, installDir);
        SetBubble(
            packageMarker,
            $"Dood v{packageMarker} ready · close Rhino to finish update");
        return new UpdateResult
        {
            Ok = true,
            Message =
                $"Dood v{packageMarker} downloaded. Close Rhino completely to finish "
                + "(File → Exit). A helper will copy into "
                + installDir
                + " after Rhino quits. Or re-download from /dood while Rhino is closed.",
            NeedsRestart = true,
            Version = packageMarker,
            NeedsForcedExit = true,
        };
    }

    /// <summary>
    /// Remote .rhp target from setup/version JSON.
    /// Prefer <c>plugin_marker_version</c> (stamp inside the zip). Fall back to <c>version</c>
    /// only when the marker is missing — never take max(setup, marker), or a setup-only bump
    /// advertises an update the zip cannot satisfy.
    /// </summary>
    static async Task<string?> FetchRemotePluginVersionAsync(string path, CancellationToken ct)
    {
        var appUrl = EsiPlatformClient.AppUrl?.TrimEnd('/');
        if (string.IsNullOrWhiteSpace(appUrl)) return null;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
            var json = await http.GetStringAsync(appUrl + path).ConfigureAwait(false);
            using var doc = JsonDocument.Parse(json);
            string? marker = null;
            string? version = null;
            if (doc.RootElement.TryGetProperty("plugin_marker_version", out var m))
                marker = m.GetString()?.Trim();
            if (doc.RootElement.TryGetProperty("version", out var v))
                version = v.GetString()?.Trim();

            if (!string.IsNullOrWhiteSpace(marker)) return marker;
            if (!string.IsNullOrWhiteSpace(version)) return version;
            return null;
        }
        catch
        {
            // ignore
        }
        return null;
    }

    static async Task<UpdateResult> DownloadBundleAsync(
        string bundleDir,
        string targetVersion,
        CancellationToken ct)
    {
        var appUrl = EsiPlatformClient.AppUrl?.TrimEnd('/');
        if (string.IsNullOrWhiteSpace(appUrl))
        {
            return new UpdateResult
            {
                Ok = false,
                Message =
                    "Esi is not linked on this PC. Open tryesi.com/dood, Download DoodSetup "
                    + "while Rhino is closed, then reopen and run du.",
            };
        }

        // Remint JWT / reuse lease before the gate — Connected vault ≠ Esi CAD auth.
        try
        {
            await EsiPlatformClient.EnsureAccessTokenFreshAsync(ct: ct).ConfigureAwait(false);
        }
        catch
        {
            // fall through to HasCadAuth check
        }

        if (!EsiPlatformClient.HasCadAuth)
        {
            return new UpdateResult
            {
                Ok = false,
                Message =
                    "Vault Connected, but Esi login is missing for download. "
                    + "File → Exit Rhino, open tryesi.com/dood → Download (DoodSetup), "
                    + "then reopen — or sign in at /dood in the browser and Connect again.",
            };
        }

        var major = RhinoApp.ExeVersion;
        if (major < 7) major = 8;
        // Bust caches with the *target* version so a fresh rhino-beta publish is fetched.
        var bust = Uri.EscapeDataString(targetVersion) + "&_t=" + DateTime.UtcNow.Ticks;
        var url = $"{appUrl}/api/rhino/download?version={major}&format=zip&_v={bust}";

        try
        {
            // Refresh again right before the GET (stale Bearer → 503 session_unavailable).
            await EsiPlatformClient.EnsureAccessTokenFreshAsync(ct: ct).ConfigureAwait(false);

            var token = EsiPlatformClient.AccessToken ?? "";
            // Parking permit alone is enough (same as LinkVault / session remint).
            if (EsiPlatformClient.HasDeviceLease && string.IsNullOrWhiteSpace(token))
                token = "";

            using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(3) };
            http.BaseAddress = new Uri(appUrl + "/");
            if (!string.IsNullOrWhiteSpace(token))
                http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var lease = EsiPlatformClient.DeviceLeaseToken;
            if (!string.IsNullOrWhiteSpace(lease))
                http.DefaultRequestHeaders.TryAddWithoutValidation("x-echo-device-lease", lease!);

            using var resp = await http.GetAsync(url, ct).ConfigureAwait(false);
            if (!resp.IsSuccessStatusCode)
            {
                var body = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
                var code = (int)resp.StatusCode;
                var hint = "";
                if (code == 401)
                    hint = " Sign in again at /dood, then retry du.";
                else if (code == 503 && body.IndexOf("session_unavailable", StringComparison.OrdinalIgnoreCase) >= 0)
                    hint = " Session check failed on Esi. Wait a minute, or reconnect at /dood, then retry du.";
                return new UpdateResult
                {
                    Ok = false,
                    Message = $"Download failed ({code}). {TrimErr(body)}{hint}",
                };
            }

            var zipPath = Path.Combine(bundleDir, "dood.zip");
            Directory.CreateDirectory(bundleDir);
            using (var fs = File.Create(zipPath))
            {
                await resp.Content.CopyToAsync(fs).ConfigureAwait(false);
            }

            ZipFile.ExtractToDirectory(zipPath, bundleDir);
            try { File.Delete(zipPath); } catch { /* ignore */ }

            // Zip layout may nest one folder.
            PromoteNestedBundle(bundleDir);
            return new UpdateResult { Ok = true, Message = "downloaded" };
        }
        catch (Exception ex)
        {
            return new UpdateResult
            {
                Ok = false,
                Message = $"Download failed: {ex.Message}",
            };
        }
    }

    static void PromoteNestedBundle(string bundleDir)
    {
        var rhp = Path.Combine(bundleDir, "Ooo.Rhino.rhp");
        if (File.Exists(rhp)) return;
        try
        {
            foreach (var dir in Directory.GetDirectories(bundleDir))
            {
                var nested = Path.Combine(dir, "Ooo.Rhino.rhp");
                if (!File.Exists(nested)) continue;
                foreach (var f in Directory.GetFiles(dir))
                    TryCopy(f, Path.Combine(bundleDir, Path.GetFileName(f)));
                break;
            }
        }
        catch
        {
            // ignore
        }
    }

    static (string? Version, string? Dir) FindNewerLocalBundle(string localVersion)
    {
        string? bestVer = null;
        string? bestDir = null;

        void Consider(string dir)
        {
            try
            {
                var rhp = Path.Combine(dir, "Ooo.Rhino.rhp");
                if (!File.Exists(rhp)) return;
                var ver = ReadMarkerVersion(rhp);
                if (string.IsNullOrWhiteSpace(ver)) return;
                if (!IsNewer(ver!, localVersion)) return;
                if (bestVer is null || IsNewer(ver!, bestVer))
                {
                    bestVer = ver;
                    bestDir = dir;
                }
            }
            catch
            {
                // ignore
            }
        }

        var esi = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".esi");
        Consider(esi);
        Consider(Path.Combine(esi, "dood-update"));
        foreach (var sub in Directory.Exists(Path.Combine(esi, "dood-update"))
                     ? Directory.GetDirectories(Path.Combine(esi, "dood-update"))
                     : Array.Empty<string>())
            Consider(sub);

        Consider(Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            "Ooo-Rhino-Plugin"));
        Consider(Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            "Ooo-Rhino-Plugin-Staging"));

        // Dev tree: …/ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/bin/Release/net48
        try
        {
            var asm = SafeAssemblyPath();
            if (!string.IsNullOrWhiteSpace(asm))
            {
                var dir = Path.GetDirectoryName(asm);
                for (var i = 0; i < 8 && !string.IsNullOrWhiteSpace(dir); i++)
                {
                    var release = Path.Combine(dir!, "bin", "Release", "net48");
                    Consider(release);
                    Consider(dir!);
                    dir = Path.GetDirectoryName(dir);
                }
            }
        }
        catch
        {
            // ignore
        }

        return (bestVer, bestDir);
    }

    static void CopyBundle(string fromDir, string toDir)
    {
        Directory.CreateDirectory(toDir);
        foreach (var name in new[] { "Ooo.Rhino.rhp", "Ooo.Client.dll" })
        {
            var src = Path.Combine(fromDir, name);
            if (File.Exists(src))
                File.Copy(src, Path.Combine(toDir, name), true);
        }
    }

    static bool TryCopy(string src, string dst)
    {
        try
        {
            File.Copy(src, dst, true);
            return true;
        }
        catch
        {
            return false;
        }
    }

    static void ScheduleReplaceAfterExit(string bundleDir, string installDir)
    {
        try
        {
            var pid = Process.GetCurrentProcess().Id;
            var stage = StagingDirectory();
            Directory.CreateDirectory(stage);
            var ps = Path.Combine(stage, "finish-update.ps1");
            var log = Path.Combine(stage, "finish-update.log");
            var primary = installDir.Replace("'", "''");
            var src = bundleDir.Replace("'", "''");
            var script =
                "$ErrorActionPreference = 'Continue'\n"
                + $"$rhinoPid = {pid}\n"
                + $"$src = '{src}'\n"
                + $"$primary = '{primary}'\n"
                + $"$log = '{log.Replace("'", "''")}'\n"
                + "function Write-Log([string]$m) {\n"
                + "  $line = ('{0:u} {1}' -f (Get-Date).ToUniversalTime(), $m)\n"
                + "  Add-Content -LiteralPath $log -Value $line -Encoding UTF8\n"
                + "}\n"
                + "function Copy-BundleTo([string]$dst) {\n"
                + "  if (-not $dst) { return $false }\n"
                + "  try {\n"
                + "    New-Item -ItemType Directory -Force -Path $dst | Out-Null\n"
                + "    Copy-Item -LiteralPath (Join-Path $src 'Ooo.Rhino.rhp') -Destination (Join-Path $dst 'Ooo.Rhino.rhp') -Force\n"
                + "    Copy-Item -LiteralPath (Join-Path $src 'Ooo.Client.dll') -Destination (Join-Path $dst 'Ooo.Client.dll') -Force\n"
                + "    Write-Log \"copied -> $dst\"\n"
                + "    return $true\n"
                + "  } catch {\n"
                + "    Write-Log \"copy failed $dst : $($_.Exception.Message)\"\n"
                + "    return $false\n"
                + "  }\n"
                + "}\n"
                + "function Wait-RhinoGone {\n"
                + "  Write-Log \"waiting for Rhino pid=$rhinoPid (and Rhinoceros.exe) to exit\"\n"
                + "  try { Wait-Process -Id $rhinoPid -Timeout 600 -ErrorAction SilentlyContinue } catch {}\n"
                + "  for ($w = 0; $w -lt 120; $w++) {\n"
                + "    $alive = @(Get-Process -Name 'Rhinoceros','Rhino' -ErrorAction SilentlyContinue)\n"
                + "    if ($alive.Count -eq 0) { Write-Log 'no Rhino process'; return }\n"
                + "    Start-Sleep -Seconds 1\n"
                + "  }\n"
                + "  Write-Log 'Rhino still running after wait; attempting copy anyway'\n"
                + "}\n"
                + "Write-Log \"finish-update start pid=$rhinoPid src=$src primary=$primary\"\n"
                + "Wait-RhinoGone\n"
                + "Start-Sleep -Seconds 2\n"
                + "$ok = $false\n"
                + "for ($i = 0; $i -lt 60; $i++) {\n"
                + "  $ok = Copy-BundleTo $primary\n"
                + "  if ($ok) { break }\n"
                + "  Start-Sleep -Seconds 1\n"
                + "}\n"
                + "$esi = Join-Path $env:USERPROFILE '.esi'\n"
                + "[void](Copy-BundleTo $esi)\n"
                + "$roots = @(\n"
                + "  (Join-Path $env:ProgramData 'McNeel\\Rhinoceros\\8.0\\Plug-ins'),\n"
                + "  (Join-Path $env:ProgramData 'McNeel\\Rhinoceros\\7.0\\Plug-ins')\n"
                + ")\n"
                + "foreach ($root in $roots) {\n"
                + "  if (-not (Test-Path -LiteralPath $root)) { continue }\n"
                + "  Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue | ForEach-Object {\n"
                + "    $rhp = Join-Path $_.FullName 'Ooo.Rhino.rhp'\n"
                + "    if (Test-Path -LiteralPath $rhp) { [void](Copy-BundleTo $_.FullName) }\n"
                + "  }\n"
                + "}\n"
                + "if ($ok) { Write-Log 'finish-update OK' } else { Write-Log 'finish-update FAILED primary' }\n";
            File.WriteAllText(ps, script, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));

            var psExe = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.System),
                "WindowsPowerShell",
                "v1.0",
                "powershell.exe");
            if (!File.Exists(psExe))
                psExe = "powershell.exe";

            // Detach via cmd start so the helper is not killed when Rhino's process tree dies.
            var cmd = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.System),
                "cmd.exe");
            var psArgs =
                $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{ps}\"";
            Process.Start(new ProcessStartInfo
            {
                FileName = File.Exists(cmd) ? cmd : "cmd.exe",
                Arguments = $"/c start \"DoodFinishUpdate\" /b \"{psExe}\" {psArgs}",
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
            });

            // Also queue for next Windows logon in case the helper dies with Rhino.
            try
            {
                using var runOnce = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(
                    @"Software\Microsoft\Windows\CurrentVersion\RunOnce");
                runOnce?.SetValue(
                    "DoodFinishUpdate",
                    $"\"{psExe}\" {psArgs}");
            }
            catch (Exception rex)
            {
                OooLog.Debug($"OOO: RunOnce update helper failed ({rex.Message})");
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: schedule update failed ({ex.Message})");
        }
    }

    /// <summary>UTF-16LE version stamp inside the .rhp (same as EchoSetup Assert).</summary>
    public static string? ReadMarkerVersion(string rhpPath)
    {
        try
        {
            var bytes = File.ReadAllBytes(rhpPath);

            // Prefer dedicated stamp [[[OOO_RHP:x.y.z]]] (avoids v1.8.x / 1.0.0-mvp confusion).
            var stamp = FindUtf16Ascii(bytes, "[[[OOO_RHP:");
            if (stamp >= 0)
            {
                var end = FindUtf16Ascii(bytes, "]]]", stamp);
                if (end > stamp)
                {
                    var slice = Encoding.Unicode.GetString(
                        bytes,
                        stamp,
                        end - stamp);
                    var m = Regex.Match(slice, @"OOO_RHP:(\d+\.\d+\.\d+)");
                    if (m.Success)
                        return m.Groups[1].Value;
                }
            }

            // Fallback: scan all 1.x.y — do NOT use \b (misses "v1.8.26" and can prefer "1.0.0-mvp").
            var text = Encoding.Unicode.GetString(bytes);
            var matches = Regex.Matches(text, @"(?<![0-9])(1\.\d+\.\d+)(?![0-9])");
            string? best = null;
            foreach (Match m in matches)
            {
                var v = m.Groups[1].Value;
                // Ignore the Core protocol default "1.0.0" when a real EchoSetup stamp exists.
                if (v == "1.0.0")
                    continue;
                if (best is null || IsNewer(v, best))
                    best = v;
            }
            return best;
        }
        catch
        {
            return null;
        }
    }

    static int FindUtf16Ascii(byte[] haystack, string ascii, int startByte = 0)
    {
        var needle = Encoding.Unicode.GetBytes(ascii);
        if (needle.Length == 0 || haystack.Length < needle.Length) return -1;
        var start = Math.Max(0, startByte);
        for (var i = start; i <= haystack.Length - needle.Length; i++)
        {
            var ok = true;
            for (var j = 0; j < needle.Length; j++)
            {
                if (haystack[i + j] != needle[j])
                {
                    ok = false;
                    break;
                }
            }
            if (ok) return i;
        }
        return -1;
    }

    public static bool IsNewer(string candidate, string current)
    {
        if (!TryParse(candidate, out var a)) return false;
        if (!TryParse(current, out var b)) return true;
        if (a.Major != b.Major) return a.Major > b.Major;
        if (a.Minor != b.Minor) return a.Minor > b.Minor;
        return a.Patch > b.Patch;
    }

    static bool TryParse(string raw, out (int Major, int Minor, int Patch) v)
    {
        v = default;
        var parts = (raw ?? "").Trim().Split('.');
        if (parts.Length < 2) return false;
        if (!int.TryParse(parts[0], out var major)) return false;
        if (!int.TryParse(parts[1], out var minor)) return false;
        var patch = 0;
        if (parts.Length > 2) int.TryParse(parts[2], out patch);
        v = (major, minor, patch);
        return true;
    }

    static string? SafeAssemblyPath()
    {
        try { return typeof(OooRhinoPlugin).Assembly.Location; }
        catch { return null; }
    }

    static string TrimErr(string body)
    {
        var t = (body ?? "").Trim();
        if (t.Length > 160) t = t.Substring(0, 160) + "...";
        return t;
    }
}

internal sealed class ProbeResult
{
    public string LocalVersion { get; set; } = "";
    public string? RemoteVersion { get; set; }
    public bool UpdateAvailable { get; set; }
    public bool FromLocalStaging { get; set; }
    public string? StagingPath { get; set; }
}

internal sealed class UpdateResult
{
    public bool Ok { get; set; }
    public bool AlreadyCurrent { get; set; }
    public bool NeedsRestart { get; set; }
    /// <summary>True when files were staged and Rhino must fully quit for the helper to copy.</summary>
    public bool NeedsForcedExit { get; set; }
    public string Message { get; set; } = "";
    public string? Version { get; set; }
}
