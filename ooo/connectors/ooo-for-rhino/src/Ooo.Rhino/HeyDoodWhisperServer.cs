using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading;
using Ooo.Client;

namespace Ooo.Rhino;

internal static partial class HeyDoodWhisper
{
    const string SmallModelUrl = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin";
    const string ServerHost = "127.0.0.1";
    const int ServerPort = 18765;

    static int _smallDownloading;
    static readonly object ServerGate = new();
    static Process? _server;
    static string? _serverModel;
    static readonly HttpClient ServerHttp = new() { Timeout = TimeSpan.FromSeconds(20) };

    static bool ReadyModel(string path)
    {
        try
        {
            return File.Exists(path) && new FileInfo(path).Length > 1_000_000;
        }
        catch
        {
            return false;
        }
    }

    static void QueueSmallDownload(Action<string>? log)
    {
        var dest = Path.Combine(Home, HeyDoodCoach.EarModelSmall);
        if (ReadyModel(dest)) return;
        if (Interlocked.Exchange(ref _smallDownloading, 1) == 1) return;
        var thread = new Thread(() =>
        {
            try
            {
                log?.Invoke("Doud is downloading a clearer ear for more accents. This happens once.");
                Download(SmallModelUrl, dest, TimeSpan.FromMinutes(20));
            }
            catch
            {
                Interlocked.Exchange(ref _smallDownloading, 0);
            }
        })
        {
            IsBackground = true,
            Name = "Doud ear",
        };
        thread.Start();
    }

    public static void Shutdown()
    {
        lock (ServerGate)
        {
            StopServerProcess();
        }
    }

    static void StopServerProcess()
    {
        try
        {
            if (_server is { HasExited: false }) _server.Kill();
        }
        catch
        {
            /* already gone */
        }
        _server = null;
        _serverModel = null;
        try
        {
            var pidPath = Path.Combine(Home, "server.pid");
            if (File.Exists(pidPath) && int.TryParse(File.ReadAllText(pidPath).Trim(), out var pid))
            {
                var proc = Process.GetProcessById(pid);
                var name = proc.ProcessName ?? "";
                if (name.IndexOf("whisper", StringComparison.OrdinalIgnoreCase) >= 0)
                    proc.Kill();
            }
        }
        catch
        {
            /* pid already exited */
        }
        try { File.Delete(Path.Combine(Home, "server.pid")); } catch { /* ignore */ }
        try { File.Delete(Path.Combine(Home, "server.model")); } catch { /* ignore */ }
    }

    static bool HealthOk()
    {
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(800));
            using var response = ServerHttp.GetAsync(
                "http://" + ServerHost + ":" + ServerPort + "/health", cts.Token).GetAwaiter().GetResult();
            var body = response.Content.ReadAsStringAsync().GetAwaiter().GetResult();
            return response.IsSuccessStatusCode && body.IndexOf("ok", StringComparison.OrdinalIgnoreCase) >= 0;
        }
        catch
        {
            return false;
        }
    }

    static bool WaitUntilReady()
    {
        var until = DateTime.UtcNow.AddSeconds(30);
        while (DateTime.UtcNow < until)
        {
            if (_server is { HasExited: true }) return false;
            if (HealthOk()) return true;
            Thread.Sleep(200);
        }
        return false;
    }

    static bool EnsureServer(string modelPath)
    {
        lock (ServerGate)
        {
            var stampModel = "";
            try
            {
                var modelFile = Path.Combine(Home, "server.model");
                if (File.Exists(modelFile)) stampModel = File.ReadAllText(modelFile).Trim();
            }
            catch
            {
                stampModel = "";
            }
            if (HealthOk() && string.Equals(stampModel, modelPath, StringComparison.OrdinalIgnoreCase))
            {
                _serverModel = modelPath;
                return true;
            }
            StopServerProcess();
            var cli = ResolveCliExe();
            if (cli is null) return false;
            var dir = Path.GetDirectoryName(cli);
            if (dir is null) return false;
            var serverExe = Path.Combine(dir, "whisper-server.exe");
            if (!File.Exists(serverExe)) return false;
            var prompt = InitialPrompt.Replace("\"", "'");
            var psi = new ProcessStartInfo
            {
                FileName = serverExe,
                WorkingDirectory = dir,
                Arguments =
                    "-m \"" + modelPath + "\" -l en -nt --no-context --host " + ServerHost +
                    " --port " + ServerPort + " --prompt \"" + prompt + "\"",
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            var process = Process.Start(psi);
            if (process is null) return false;
            process.OutputDataReceived += (_, _) => { };
            process.ErrorDataReceived += (_, _) => { };
            try
            {
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
            }
            catch
            {
                /* server still runs */
            }
            _server = process;
            _serverModel = modelPath;
            try
            {
                File.WriteAllText(Path.Combine(Home, "server.pid"), process.Id.ToString());
                File.WriteAllText(Path.Combine(Home, "server.model"), modelPath);
            }
            catch
            {
                /* health check still works */
            }
            return WaitUntilReady();
        }
    }

    static string? TryServerTranscribe(string modelPath, string wavPath)
    {
        try
        {
            if (!EnsureServer(modelPath)) return null;
            using var form = new MultipartFormDataContent();
            var audio = new ByteArrayContent(File.ReadAllBytes(wavPath));
            audio.Headers.ContentType = new MediaTypeHeaderValue("audio/wav");
            form.Add(audio, "file", "speech.wav");
            form.Add(new StringContent("json"), "response_format");
            form.Add(new StringContent("en"), "language");
            form.Add(new StringContent(InitialPrompt), "prompt");
            using var response = ServerHttp.PostAsync(
                "http://" + ServerHost + ":" + ServerPort + "/inference", form).GetAwaiter().GetResult();
            if (!response.IsSuccessStatusCode) return null;
            var body = response.Content.ReadAsStringAsync().GetAwaiter().GetResult();
            using var doc = JsonDocument.Parse(body);
            if (!doc.RootElement.TryGetProperty("text", out var text)) return null;
            var heard = text.GetString();
            return string.IsNullOrWhiteSpace(heard) ? null : heard.Trim();
        }
        catch
        {
            return null;
        }
    }
}
