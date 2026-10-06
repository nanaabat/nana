using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Threading;

namespace Ooo.Rhino;

/// <summary>
/// Local Whisper listen. The model and whisper-cli live in ~/.esi/whisper.
/// A warm whisper-server on 127.0.0.1 keeps the multilingual ear loaded.
/// Audio never leaves this PC. The quiet Doud build never calls this.
/// </summary>
internal static partial class HeyDoodWhisper
{
    const string BaseModelUrl = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin";
    const string TinyModelUrl = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin";
    const string BinUrl = "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.6/whisper-bin-x64.zip";
    const string BaseModelFile = "ggml-base.en.bin";
    const string TinyModelFile = "ggml-tiny.en.bin";

    /// <summary>Whisper initial_prompt: wake words and CAD vocabulary (shared with Illustrator).</summary>
    internal const string InitialPrompt =
        "Hey Doud, Doud, dude, Connect, Seal, Land, vault, sheet, moment, Extrude, Move, curve, surface, mesh, gumball, History panel, Rhino, Illustrator.";

    internal readonly struct TranscribeResult
    {
        public string? Text { get; init; }
        public int ExitCode { get; init; }
    }

    public static string Home
    {
        get
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            return Path.Combine(home, ".esi", "whisper");
        }
    }

    public static string? Ensure(Action<string>? log = null)
    {
        try
        {
            Directory.CreateDirectory(Home);
            var baseModel = Path.Combine(Home, BaseModelFile);
            var tinyModel = Path.Combine(Home, TinyModelFile);
            var exe = Path.Combine(Home, "whisper-cli.exe");
            if (!File.Exists(baseModel))
            {
                log?.Invoke("Doud is downloading Whisper base.en. This happens once.");
                Download(BaseModelUrl, baseModel);
            }
            if (!File.Exists(tinyModel))
            {
                log?.Invoke("Doud is downloading Whisper tiny fallback. This happens once.");
                Download(TinyModelUrl, tinyModel);
            }
            if (!File.Exists(exe) || !CliHasNativeDlls(Path.GetDirectoryName(exe)!))
            {
                var zip = Path.Combine(Home, "whisper-bin.zip");
                if (!File.Exists(zip))
                {
                    log?.Invoke("Doud is downloading Whisper tools. This happens once.");
                    Download(BinUrl, zip);
                }
                if (File.Exists(zip))
                {
                    var staging = Path.Combine(Home, "_whisper_bin");
                    if (Directory.Exists(staging))
                    {
                        try { Directory.Delete(staging, true); } catch { /* keep going */ }
                    }
                    Directory.CreateDirectory(staging);
                    ZipFile.ExtractToDirectory(zip, staging);
                    FlattenWhisperBinariesFrom(staging, log);
                    try { Directory.Delete(staging, true); } catch { /* keep going */ }
                    try { File.Delete(zip); } catch { /* keep going */ }
                }
                FlattenWhisperBinaries(log);
            }
            if (ResolveModelPath() is null || ResolveCliExe() is null)
                return "Doud could not install Whisper. Use HeyDood Ask.";
            QueueSmallDownload(log);
            return null;
        }
        catch (Exception ex)
        {
            return "Doud could not install Whisper: " + ex.Message;
        }
    }

    static void FlattenWhisperBinaries(Action<string>? log) => FlattenWhisperBinariesFrom(Home, log);

    static void FlattenWhisperBinariesFrom(string root, Action<string>? log)
    {
        if (!Directory.Exists(root)) return;
        var found = Directory.GetFiles(root, "whisper-cli.exe", SearchOption.AllDirectories);
        if (found.Length == 0) return;
        var srcDir = Path.GetDirectoryName(found[0]);
        if (srcDir is null) return;
        if (!CliHasNativeDlls(srcDir))
        {
            foreach (var path in found)
            {
                var dir = Path.GetDirectoryName(path);
                if (dir is not null && CliHasNativeDlls(dir))
                {
                    srcDir = dir;
                    break;
                }
            }
        }
        if (!CliHasNativeDlls(srcDir)) return;
        foreach (var file in Directory.GetFiles(srcDir))
        {
            var name = Path.GetFileName(file);
            if (string.IsNullOrEmpty(name)) continue;
            var dest = Path.Combine(Home, name);
            if (string.Equals(Path.GetFullPath(srcDir), Path.GetFullPath(Home), StringComparison.OrdinalIgnoreCase)
                && string.Equals(Path.GetFullPath(file), Path.GetFullPath(dest), StringComparison.OrdinalIgnoreCase))
                continue;
            try
            {
                File.Copy(file, dest, true);
            }
            catch
            {
                log?.Invoke("Doud: could not copy Whisper file " + name);
            }
        }
    }

    static bool CliHasNativeDlls(string dir) =>
        Directory.Exists(dir) && Directory.GetFiles(dir, "*.dll").Length > 0;

    static string? ResolveCliExe()
    {
        var candidates = new List<string>();
        var root = Path.Combine(Home, "whisper-cli.exe");
        if (File.Exists(root)) candidates.Add(root);
        try
        {
            candidates.AddRange(Directory.GetFiles(Home, "whisper-cli.exe", SearchOption.AllDirectories));
        }
        catch
        {
            /* ignore */
        }

        foreach (var path in candidates.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var dir = Path.GetDirectoryName(path);
            if (dir is null) continue;
            if (CliHasNativeDlls(dir)) return path;
        }

        return candidates.FirstOrDefault(File.Exists);
    }

    public static string? TranscribeWav(string wavPath) => TranscribeWavDetailed(wavPath).Text;

    static string? ResolveModelPath()
    {
        var name = Ooo.Client.HeyDoodCoach.PickEarModel(
            ReadyModel(Path.Combine(Home, Ooo.Client.HeyDoodCoach.EarModelSmall)),
            ReadyModel(Path.Combine(Home, BaseModelFile)),
            ReadyModel(Path.Combine(Home, TinyModelFile)));
        return name.Length == 0 ? null : Path.Combine(Home, name);
    }

    public static TranscribeResult TranscribeWavDetailed(string wavPath)
    {
        var exe = ResolveCliExe();
        if (exe is null || !File.Exists(wavPath))
            return new TranscribeResult { ExitCode = -1 };

        var primary = ResolveModelPath();
        if (primary is null)
            return new TranscribeResult { ExitCode = -1 };

        var heard = TryServerTranscribe(primary, wavPath);
        if (!string.IsNullOrWhiteSpace(heard))
            return new TranscribeResult { Text = heard.Trim(), ExitCode = 0 };

        var result = RunTranscribe(exe, primary, wavPath);
        if (!string.IsNullOrWhiteSpace(result.Text) || result.ExitCode == 0)
            return result;

        var tiny = Path.Combine(Home, TinyModelFile);
        if (string.Equals(primary, tiny, StringComparison.OrdinalIgnoreCase) || !File.Exists(tiny))
            return result;

        return RunTranscribe(exe, tiny, wavPath);
    }

    static TranscribeResult RunTranscribe(string exe, string model, string wavPath)
    {
        var workDir = Path.GetDirectoryName(exe)!;
        var prompt = InitialPrompt.Replace("\"", "'");
        var psi = new ProcessStartInfo
        {
            FileName = exe,
            WorkingDirectory = workDir,
            Arguments =
                "-m \"" + model + "\" -f \"" + wavPath + "\" -nt -np -l en --prompt \"" + prompt + "\"",
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        using var process = Process.Start(psi);
        if (process is null) return new TranscribeResult { ExitCode = -1 };
        var stdout = process.StandardOutput.ReadToEnd();
        var stderr = process.StandardError.ReadToEnd();
        if (!process.WaitForExit(20000))
        {
            try { process.Kill(); } catch { /* ignore */ }
            return new TranscribeResult { ExitCode = -2 };
        }

        var text = PickTranscript(stdout, stderr);
        return new TranscribeResult { Text = string.IsNullOrWhiteSpace(text) ? null : text.Trim(), ExitCode = process.ExitCode };
    }

    static string? PickTranscript(string stdout, string stderr)
    {
        var parts = new List<string>();
        foreach (var raw in new[] { stdout, stderr })
        {
            if (string.IsNullOrWhiteSpace(raw)) continue;
            var trimmed = raw.Trim();
            if (trimmed.Length > 0 && !LooksLikeWhisperMeta(trimmed))
                parts.Add(trimmed);
            foreach (var line in raw.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
            {
                var t = line.Trim();
                if (t.Length == 0 || LooksLikeWhisperMeta(t)) continue;
                parts.Add(t);
            }
        }

        if (parts.Count == 0) return null;
        return string.Join(" ", parts.Distinct(StringComparer.OrdinalIgnoreCase));
    }

    static bool LooksLikeWhisperMeta(string t)
    {
        if (t.StartsWith("whisper_", StringComparison.OrdinalIgnoreCase)) return true;
        if (t.StartsWith("[", StringComparison.Ordinal)) return true;
        if (t.IndexOf("load time", StringComparison.OrdinalIgnoreCase) >= 0) return true;
        if (t.IndexOf("whisper.cpp", StringComparison.OrdinalIgnoreCase) >= 0) return true;
        if (t.StartsWith("main:", StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    static void Download(string url, string dest) => Download(url, dest, TimeSpan.FromMinutes(5));

    static void Download(string url, string dest, TimeSpan timeout)
    {
        using var http = new HttpClient { Timeout = timeout };
        var bytes = http.GetByteArrayAsync(url).GetAwaiter().GetResult();
        var partial = dest + ".partial";
        File.WriteAllBytes(partial, bytes);
        if (File.Exists(dest)) File.Delete(dest);
        File.Move(partial, dest);
    }

    const int WimData = 0x03C0;
    const int CallbackFunction = 0x00030000;
    const int WaveMapper = -1;

    static readonly WaveInDelegate WaveInProc = OnWaveIn;
    static ManualResetEvent? RecordDone;

    static void OnWaveIn(IntPtr hWaveIn, uint msg, IntPtr dwInstance, IntPtr dwParam1, IntPtr dwParam2)
    {
        if (msg == WimData)
            RecordDone?.Set();
    }

    static IntPtr _pttHandle;
    static IntPtr _pttHeader;
    static IntPtr _pttBuffer;
    static ManualResetEventSlim? _pttRelease;

    /// <summary>Record until <paramref name="release"/> is set or <paramref name="maxSeconds"/> elapses.</summary>
    public static bool RecordWavPtt(string path, ManualResetEventSlim release, int maxSeconds, out int peakSample)
    {
        peakSample = 0;
        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows)) return false;
        if (maxSeconds < 1) maxSeconds = 1;
        if (maxSeconds > 45) maxSeconds = 45;
        _pttRelease = release;
        const int rate = 16000;
        var byteCount = rate * 2 * maxSeconds;
        _pttBuffer = Marshal.AllocHGlobal(byteCount);
        var headerSize = Marshal.SizeOf(typeof(WaveHdr));
        _pttHeader = Marshal.AllocHGlobal(headerSize);
        _pttHandle = IntPtr.Zero;
        RecordDone = new ManualResetEvent(false);
        try
        {
            var format = new WaveFormat
            {
                FormatTag = 1,
                Channels = 1,
                SamplesPerSec = rate,
                BitsPerSample = 16,
                BlockAlign = 2,
                AvgBytesPerSec = rate * 2,
            };
            if (waveInOpen(out _pttHandle, WaveMapper, ref format, WaveInProc, IntPtr.Zero, CallbackFunction) != 0)
                return false;
            var hdr = new WaveHdr { Data = _pttBuffer, BufferLength = byteCount };
            Marshal.StructureToPtr(hdr, _pttHeader, false);
            if (waveInPrepareHeader(_pttHandle, _pttHeader, headerSize) != 0) return false;
            if (waveInAddBuffer(_pttHandle, _pttHeader, headerSize) != 0) return false;
            if (waveInStart(_pttHandle) != 0) return false;
            var deadline = Environment.TickCount + maxSeconds * 1000;
            while (!release.IsSet && Environment.TickCount < deadline)
                release.Wait(50);
            waveInStop(_pttHandle);
            RecordDone?.WaitOne(1500);
            waveInReset(_pttHandle);
            waveInUnprepareHeader(_pttHandle, _pttHeader, headerSize);
            hdr = (WaveHdr)Marshal.PtrToStructure(_pttHeader, typeof(WaveHdr))!;
            var recorded = hdr.BytesRecorded > 0 ? hdr.BytesRecorded : 0;
            if (recorded < rate / 2) return false;
            var pcm = new byte[recorded];
            Marshal.Copy(_pttBuffer, pcm, 0, recorded);
            peakSample = PeakPcm16(pcm);
            if (peakSample < 200) return false;
            WriteWav(path, pcm, rate);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            _pttRelease = null;
            RecordDone?.Dispose();
            RecordDone = null;
            if (_pttHandle != IntPtr.Zero) waveInClose(_pttHandle);
            _pttHandle = IntPtr.Zero;
            if (_pttBuffer != IntPtr.Zero) Marshal.FreeHGlobal(_pttBuffer);
            _pttBuffer = IntPtr.Zero;
            if (_pttHeader != IntPtr.Zero) Marshal.FreeHGlobal(_pttHeader);
            _pttHeader = IntPtr.Zero;
        }
    }

    public static bool RecordWav(string path, int seconds) => RecordWav(path, seconds, out _);

    public static bool RecordWav(string path, int seconds, out int peakSample)
    {
        peakSample = 0;
        if (seconds < 1) seconds = 1;
        const int rate = 16000;
        const int minPeak = 400;
        byte[]? bestPcm = null;
        var bestPeak = 0;
        var devices = new List<int> { WaveMapper };
        var count = waveInGetNumDevs();
        for (var i = 0; i < count; i++)
            devices.Add(i);

        foreach (var device in devices)
        {
            if (!TryRecordDevice(device, seconds, rate, out var pcm, out var peak)) continue;
            if (peak <= bestPeak) continue;
            bestPcm = pcm;
            bestPeak = peak;
            if (peak >= minPeak) break;
        }

        if (bestPcm is null || bestPeak < 200)
            return false;

        peakSample = bestPeak;
        WriteWav(path, bestPcm, rate);
        return true;
    }

    static bool TryRecordDevice(int deviceId, int seconds, int rate, out byte[] pcm, out int peak)
    {
        pcm = Array.Empty<byte>();
        peak = 0;
        var byteCount = rate * 2 * seconds;
        var buffer = Marshal.AllocHGlobal(byteCount);
        var headerSize = Marshal.SizeOf(typeof(WaveHdr));
        var header = Marshal.AllocHGlobal(headerSize);
        var handle = IntPtr.Zero;
        RecordDone = new ManualResetEvent(false);
        try
        {
            var format = new WaveFormat
            {
                FormatTag = 1,
                Channels = 1,
                SamplesPerSec = rate,
                BitsPerSample = 16,
                BlockAlign = 2,
                AvgBytesPerSec = rate * 2,
            };
            if (waveInOpen(out handle, deviceId, ref format, WaveInProc, IntPtr.Zero, CallbackFunction) != 0)
                return false;
            var hdr = new WaveHdr { Data = buffer, BufferLength = byteCount };
            Marshal.StructureToPtr(hdr, header, false);
            if (waveInPrepareHeader(handle, header, headerSize) != 0) return false;
            if (waveInAddBuffer(handle, header, headerSize) != 0) return false;
            if (waveInStart(handle) != 0) return false;
            Thread.Sleep(seconds * 1000);
            waveInStop(handle);
            RecordDone.WaitOne(2000);
            waveInReset(handle);
            waveInUnprepareHeader(handle, header, headerSize);
            hdr = (WaveHdr)Marshal.PtrToStructure(header, typeof(WaveHdr))!;
            var recorded = hdr.BytesRecorded > 0 ? hdr.BytesRecorded : byteCount;
            if (recorded < rate) return false;
            pcm = new byte[recorded];
            Marshal.Copy(buffer, pcm, 0, recorded);
            peak = PeakPcm16(pcm);
            return peak >= 200;
        }
        catch
        {
            return false;
        }
        finally
        {
            RecordDone?.Dispose();
            RecordDone = null;
            if (handle != IntPtr.Zero) waveInClose(handle);
            Marshal.FreeHGlobal(buffer);
            Marshal.FreeHGlobal(header);
        }
    }

    static int PeakPcm16(byte[] pcm)
    {
        var peak = 0;
        for (var i = 0; i + 1 < pcm.Length; i += 2)
        {
            var sample = Math.Abs(BitConverter.ToInt16(pcm, i));
            if (sample > peak) peak = sample;
        }
        return peak;
    }

    static void WriteWav(string path, byte[] pcm, int rate)
    {
        using var stream = File.Create(path);
        using var writer = new BinaryWriter(stream);
        writer.Write(System.Text.Encoding.ASCII.GetBytes("RIFF"));
        writer.Write(36 + pcm.Length);
        writer.Write(System.Text.Encoding.ASCII.GetBytes("WAVE"));
        writer.Write(System.Text.Encoding.ASCII.GetBytes("fmt "));
        writer.Write(16);
        writer.Write((short)1);
        writer.Write((short)1);
        writer.Write(rate);
        writer.Write(rate * 2);
        writer.Write((short)2);
        writer.Write((short)16);
        writer.Write(System.Text.Encoding.ASCII.GetBytes("data"));
        writer.Write(pcm.Length);
        writer.Write(pcm);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct WaveFormat
    {
        public short FormatTag;
        public short Channels;
        public int SamplesPerSec;
        public int AvgBytesPerSec;
        public short BlockAlign;
        public short BitsPerSample;
        public short ExtraSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct WaveHdr
    {
        public IntPtr Data;
        public int BufferLength;
        public int BytesRecorded;
        public IntPtr User;
        public int Flags;
        public int Loops;
        public IntPtr Next;
        public IntPtr Reserved;
    }

    delegate void WaveInDelegate(IntPtr hWaveIn, uint msg, IntPtr dwInstance, IntPtr dwParam1, IntPtr dwParam2);

    [DllImport("winmm.dll")]
    static extern int waveInOpen(
        out IntPtr handle,
        int deviceId,
        ref WaveFormat format,
        WaveInDelegate callback,
        IntPtr instance,
        int flags);

    [DllImport("winmm.dll")]
    static extern int waveInPrepareHeader(IntPtr handle, IntPtr header, int size);

    [DllImport("winmm.dll")]
    static extern int waveInAddBuffer(IntPtr handle, IntPtr header, int size);

    [DllImport("winmm.dll")]
    static extern int waveInStart(IntPtr handle);

    [DllImport("winmm.dll")]
    static extern int waveInStop(IntPtr handle);

    [DllImport("winmm.dll")]
    static extern int waveInUnprepareHeader(IntPtr handle, IntPtr header, int size);

    [DllImport("winmm.dll")]
    static extern int waveInClose(IntPtr handle);

    [DllImport("winmm.dll")]
    static extern int waveInReset(IntPtr handle);

    [DllImport("winmm.dll")]
    static extern int waveInGetNumDevs();
}
