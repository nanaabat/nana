using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Threading;

namespace Ooo.Rhino;

/// <summary>
/// Local Whisper listen. The model and whisper-cli live in ~/.esi/whisper.
/// Audio never leaves this PC. The quiet Doud build never calls this.
/// </summary>
internal static class HeyDoodWhisper
{
    const string ModelUrl = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin";
    const string BinUrl = "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.6/whisper-bin-x64.zip";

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
            var model = Path.Combine(Home, "ggml-tiny.en.bin");
            var exe = Path.Combine(Home, "whisper-cli.exe");
            if (!File.Exists(model))
            {
                log?.Invoke("Doud is downloading Whisper. This happens once.");
                Download(ModelUrl, model);
            }
            if (!File.Exists(exe))
            {
                var zip = Path.Combine(Home, "whisper-bin.zip");
                Download(BinUrl, zip);
                ZipFile.ExtractToDirectory(zip, Home);
                if (!File.Exists(exe))
                {
                    var found = Directory.GetFiles(Home, "whisper-cli.exe", SearchOption.AllDirectories);
                    if (found.Length > 0) File.Copy(found[0], exe, true);
                }
                try { File.Delete(zip); } catch { /* keep going */ }
            }
            if (!File.Exists(model) || !File.Exists(exe))
                return "Doud could not install Whisper. Use HeyDood Ask.";
            return null;
        }
        catch (Exception ex)
        {
            return "Doud could not install Whisper: " + ex.Message;
        }
    }

    public static string? TranscribeWav(string wavPath)
    {
        var exe = Path.Combine(Home, "whisper-cli.exe");
        var model = Path.Combine(Home, "ggml-tiny.en.bin");
        if (!File.Exists(exe) || !File.Exists(model) || !File.Exists(wavPath)) return null;
        var psi = new ProcessStartInfo
        {
            FileName = exe,
            Arguments = "-m \"" + model + "\" -f \"" + wavPath + "\" -nt -np -l en",
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        using var process = Process.Start(psi);
        if (process is null) return null;
        var stdout = process.StandardOutput.ReadToEnd();
        var stderr = process.StandardError.ReadToEnd();
        if (!process.WaitForExit(20000))
        {
            try { process.Kill(); } catch { /* ignore */ }
            return null;
        }
        var text = PickTranscript(stdout, stderr);
        return string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }

    static string? PickTranscript(string stdout, string stderr)
    {
        foreach (var raw in new[] { stdout, stderr })
        {
            if (string.IsNullOrWhiteSpace(raw)) continue;
            foreach (var line in raw.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
            {
                var t = line.Trim();
                if (t.Length == 0) continue;
                if (t.StartsWith("whisper_", StringComparison.OrdinalIgnoreCase)) continue;
                if (t.StartsWith("[", StringComparison.Ordinal)) continue;
                if (t.IndexOf("load time", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                return t;
            }
        }
        return null;
    }

    static void Download(string url, string dest)
    {
        using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(5) };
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
        if (msg == WimData || msg == 0x03C3)
            RecordDone?.Set();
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
        var devices = new System.Collections.Generic.List<int> { WaveMapper };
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
            RecordDone.WaitOne(TimeSpan.FromMilliseconds(seconds * 1000 + 1500));
            waveInStop(handle);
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
