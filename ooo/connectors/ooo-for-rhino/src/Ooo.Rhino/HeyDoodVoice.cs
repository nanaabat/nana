using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Speech.Synthesis;
using System.Threading;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Local listen. Whisper transcribes on this PC. Speaking uses Windows SAPI.
/// Push-to-talk (default Ctrl+Shift+Space while Rhino is foreground) or optional continuous loop.
/// Started only by HeyDood On, never during modeling commands.
/// </summary>
internal static class HeyDoodVoice
{
    private static SpeechSynthesizer? _synth;
    private static long _lastListenHintTicks;
    private static Thread? _thread;
    private static readonly ManualResetEventSlim StopPump = new(false);
    private static int _running;
    private static ManualResetEventSlim? _pttRelease;
    private static Thread? _pttRecordThread;
    private static int _pttPeak;
    private static int _speakGen;

    public static bool IsRunning => Volatile.Read(ref _running) == 1;

    public static string? Start(Action<string> onPhrase)
    {
        Stop();
        var ready = HeyDoodWhisper.Ensure(OooLog.Line);
        if (ready is not null) return ready;

        var ptt = HeyDoodConfig.ReadPtt();
        if (ptt.Enabled && !ptt.ContinuousListen && RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            return StartPtt(onPhrase, ptt);

        return StartContinuous(onPhrase);
    }

    static string? StartPtt(Action<string> onPhrase, HeyDoodConfig.PttSettings ptt)
    {
        PhraseHandler = onPhrase;
        Volatile.Write(ref _running, 1);
        var wav = Path.Combine(Path.GetTempPath(), "doud-ptt.wav");
        var error = HeyDoodPttHotkey.Start(
            ptt,
            () => BeginPttCapture(wav),
            () => FinishPttCapture(wav));
        if (error is not null)
        {
            Volatile.Write(ref _running, 0);
            PhraseHandler = null;
            return error;
        }
        var label = HeyDoodPttHotkey.ActiveChordLabel;
        return string.IsNullOrWhiteSpace(label)
            ? "Doud push-to-talk is on. Hold the chord, speak, release."
            : "Doud push-to-talk is on. Hold " + label + ", speak, release.";
    }

    static void BeginPttCapture(string wav)
    {
        _pttRelease = new ManualResetEventSlim(false);
        var release = _pttRelease;
        _pttRecordThread = new Thread(() =>
        {
            try
            {
                HeyDoodWhisper.RecordWavPtt(wav, release, 30, out var peak);
                _pttPeak = peak;
            }
            catch
            {
                _pttPeak = 0;
            }
        })
        {
            IsBackground = true,
            Name = "Doud PTT record",
        };
        _pttRecordThread.Start();
    }

    static void FinishPttCapture(string wav)
    {
        try { _pttRelease?.Set(); } catch { /* ignore */ }
        var thread = _pttRecordThread;
        if (thread is not null && thread.IsAlive)
            thread.Join(TimeSpan.FromSeconds(3));
        _pttRecordThread = null;
        _pttRelease?.Dispose();
        _pttRelease = null;

        if (!File.Exists(wav))
        {
            MaybeListenHint(HeyDoodSttMessages.QuietClip);
            return;
        }

        DispatchHeard(wav, _pttPeak);
    }

    /// <summary>
    /// Screenshot and Whisper run together. A quiet or empty clip asks once to repeat
    /// and never starts a lesson.
    /// </summary>
    static void DispatchHeard(string wav, int peak)
    {
        byte[]? jpeg = null;
        var captureDone = new ManualResetEventSlim(false);
        try
        {
            global::Rhino.RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                try { jpeg = HeyDoodCapture.TryJpeg(global::Rhino.RhinoDoc.ActiveDoc); }
                catch { jpeg = null; }
                captureDone.Set();
            }));
        }
        catch
        {
            captureDone.Set();
        }

        var transcribe = HeyDoodWhisper.TranscribeWavDetailed(wav);
        captureDone.Wait(TimeSpan.FromSeconds(4));
        captureDone.Dispose();

        var text = transcribe.Text;
        if (!HeyDoodSttMessages.ShouldDispatchTranscript(peak, text))
        {
            MaybeListenHint(HeyDoodSttMessages.DescribeFailure(transcribe.ExitCode, peak));
            return;
        }

        HeyDoodCapture.Stash(jpeg);
        var handler = PhraseHandler;
        if (handler is null) return;
        global::Rhino.RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            try { handler(text!); } catch { /* teacher must not throw into Rhino */ }
        }));
    }

    static string? StartContinuous(Action<string> onPhrase)
    {
        var error = "";
        StopPump.Reset();
        var started = new ManualResetEventSlim(false);
        var thread = new Thread(() =>
        {
            try
            {
                PhraseHandler = onPhrase;
                Volatile.Write(ref _running, 1);
                started.Set();
                var wav = Path.Combine(Path.GetTempPath(), "doud-listen.wav");
                while (!StopPump.IsSet)
                {
                    if (!HeyDoodWhisper.RecordWav(wav, 5, out var peak))
                    {
                        MaybeListenHint(HeyDoodSttMessages.MicRecordFailed);
                        Thread.Sleep(500);
                        continue;
                    }
                    if (StopPump.IsSet) continue;
                    DispatchHeard(wav, peak);
                }
            }
            catch (Exception ex)
            {
                error = "Doud voice did not start: " + ex.GetBaseException().Message;
                Volatile.Write(ref _running, 0);
            }
            finally
            {
                started.Set();
            }
        });
        thread.IsBackground = true;
        thread.SetApartmentState(ApartmentState.STA);
        thread.Name = "Doud voice";
        _thread = thread;
        thread.Start();
        started.Wait(TimeSpan.FromSeconds(4));
        return string.IsNullOrEmpty(error) && IsRunning
            ? null
            : (string.IsNullOrEmpty(error) ? "Doud voice did not start." : error);
    }

    public static void Stop()
    {
        Volatile.Write(ref _running, 0);
        PhraseHandler = null;
        HeyDoodPttHotkey.Stop();
        try { _pttRelease?.Set(); } catch { /* ignore */ }
        StopPump.Set();
        var pttThread = _pttRecordThread;
        if (pttThread is not null && pttThread.IsAlive && Thread.CurrentThread != pttThread)
            pttThread.Join(TimeSpan.FromSeconds(2));
        _pttRecordThread = null;
        var thread = _thread;
        if (thread is not null && thread.IsAlive && Thread.CurrentThread != thread)
            thread.Join(TimeSpan.FromSeconds(2));
        _thread = null;
        try { _synth?.Dispose(); } catch { /* ignore */ }
        _synth = null;
        HeyDoodWhisper.Shutdown();
    }

    static void MaybeListenHint(string line)
    {
        var now = DateTime.UtcNow.Ticks / TimeSpan.TicksPerMillisecond;
        if (now - _lastListenHintTicks < 15000) return;
        _lastListenHintTicks = now;
        OooLog.Line(line);
        Speak(line);
    }

    public static void Speak(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        var gen = Interlocked.Increment(ref _speakGen);
        var parts = HeyDoodCoach.SplitForSpeech(text);
        _ = System.Threading.Tasks.Task.Run(async () =>
        {
            var jobs = new System.Threading.Tasks.Task<byte[]?>[parts.Count];
            for (var i = 0; i < parts.Count; i++)
                jobs[i] = HeyDoodSpeech.TryWavAsync(parts[i]);
            var played = false;
            for (var i = 0; i < jobs.Length; i++)
            {
                byte[]? wav = null;
                try { wav = await jobs[i].ConfigureAwait(false); } catch { wav = null; }
                if (gen != Volatile.Read(ref _speakGen)) return;
                if (wav is not null && PlayWavWindows(wav)) played = true;
                else if (!played) break;
            }
            if (gen != Volatile.Read(ref _speakGen)) return;
            if (!played) SpeakSapi(text, blocking: false);
        });
    }

    /// <summary>Mic test and boot prompts: must be audible (sync, STA thread). Neural first, natural voice if that fails.</summary>
    public static void SpeakBlocking(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        var gen = Interlocked.Increment(ref _speakGen);
        var parts = HeyDoodCoach.SplitForSpeech(text);
        var played = false;
        for (var i = 0; i < parts.Count; i++)
        {
            byte[]? wav = null;
            try { wav = HeyDoodSpeech.TryWavAsync(parts[i]).GetAwaiter().GetResult(); }
            catch { wav = null; }
            if (gen != Volatile.Read(ref _speakGen)) return;
            if (wav is not null && PlayWavWindows(wav)) played = true;
            else if (!played) break;
        }
        if (gen != Volatile.Read(ref _speakGen)) return;
        if (!played) SpeakSapi(text, blocking: true);
    }

    /// <summary>Fallback voice. The string spoken here is the pronounce rewrite, not the command-line spelling.</summary>
    static void SpeakSapi(string displayText, bool blocking)
    {
        var spoken = HeyDoodCoach.PronounceForSpeech(displayText);
        if (spoken.Length == 0) return;
        if (TrySpeakOneCore(spoken, blocking)) return;
        try
        {
            _synth ??= CreateSynth();
            _synth.SpeakAsyncCancelAll();
            _synth.SetOutputToDefaultAudioDevice();
            if (blocking) _synth.Speak(spoken);
            else _synth.SpeakAsync(spoken);
            return;
        }
        catch
        {
            if (!blocking) return;
        }

        try
        {
            var synthType = Type.GetTypeFromProgID("SAPI.SpVoice");
            if (synthType is null) return;
            var voice = Activator.CreateInstance(synthType);
            TrySelectSpVoice(voice, synthType);
            synthType.InvokeMember("Speak", BindingFlags.InvokeMethod, null, voice, new object[] { spoken, 0 });
        }
        catch
        {
            // Command line already has the lesson.
        }
    }

    [DllImport("winmm.dll", EntryPoint = "PlaySound", SetLastError = true)]
    static extern bool PlaySound(IntPtr pszSound, IntPtr hmod, uint fdwSound);

    static bool PlayWavWindows(byte[] wav)
    {
        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows)) return false;
        if (wav.Length < 44 || wav[0] != (byte)'R' || wav[1] != (byte)'I') return false;
        var pin = GCHandle.Alloc(wav, GCHandleType.Pinned);
        try
        {
            return PlaySound(pin.AddrOfPinnedObject(), IntPtr.Zero, 0x0004 | 0x0000 | 0x0002);
        }
        catch
        {
            return false;
        }
        finally
        {
            pin.Free();
        }
    }

    /// <summary>
    /// Windows OneCore natural voices (Aria, Jenny) before the classic desktop SAPI voice.
    /// </summary>
    static bool TrySpeakOneCore(string spoken, bool blocking)
    {
        try
        {
            var synthType = Type.GetTypeFromProgID("SAPI.SpVoice");
            var catType = Type.GetTypeFromProgID("SAPI.SpObjectTokenCategory");
            if (synthType is null || catType is null) return false;
            var cat = Activator.CreateInstance(catType);
            if (cat is null) return false;
            catType.InvokeMember(
                "SetId",
                BindingFlags.InvokeMethod,
                null,
                cat,
                new object[] { @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices", false });
            var voices = catType.InvokeMember(
                "EnumerateTokens",
                BindingFlags.InvokeMethod,
                null,
                cat,
                new object[] { "Language=409", "" });
            if (voices is null) return false;
            var count = (int)(voices.GetType().InvokeMember("Count", BindingFlags.GetProperty, null, voices, null) ?? 0);
            object? chosen = null;
            for (var i = 0; i < count; i++)
            {
                var item = voices.GetType().InvokeMember("Item", BindingFlags.InvokeMethod, null, voices, new object[] { i });
                var desc = item?.GetType().InvokeMember("GetDescription", BindingFlags.InvokeMethod, null, item, null) as string ?? "";
                var natural = desc.IndexOf("Natural", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Aria", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Jenny", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Guy", StringComparison.OrdinalIgnoreCase) >= 0;
                if (!natural) continue;
                chosen = item;
                if (desc.IndexOf("Natural", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Aria", StringComparison.OrdinalIgnoreCase) >= 0)
                    break;
            }
            if (chosen is null) return false;
            var voice = Activator.CreateInstance(synthType);
            if (voice is null) return false;
            synthType.InvokeMember("Voice", BindingFlags.SetProperty, null, voice, new object[] { chosen });
            synthType.InvokeMember(
                "Speak",
                BindingFlags.InvokeMethod,
                null,
                voice,
                new object[] { spoken, blocking ? 0 : 1 });
            return true;
        }
        catch
        {
            return false;
        }
    }

    static void TrySelectSpVoice(object voice, Type synthType)
    {
        try
        {
            var voices = synthType.InvokeMember("GetVoices", BindingFlags.InvokeMethod, null, voice, new object[] { "Language=409", "" });
            if (voices is null) return;
            var count = (int)(voices.GetType().InvokeMember("Count", BindingFlags.GetProperty, null, voices, null) ?? 0);
            for (var i = 0; i < count; i++)
            {
                var item = voices.GetType().InvokeMember("Item", BindingFlags.InvokeMethod, null, voices, new object[] { i });
                var desc = item?.GetType().InvokeMember("GetDescription", BindingFlags.InvokeMethod, null, item, null) as string ?? "";
                if (desc.IndexOf("Natural", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Jenny", StringComparison.OrdinalIgnoreCase) >= 0
                    || desc.IndexOf("Zira", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    synthType.InvokeMember("Voice", BindingFlags.SetProperty, null, voice, new object[] { item });
                    return;
                }
            }
        }
        catch
        {
            /* default voice */
        }
    }

    static SpeechSynthesizer CreateSynth()
    {
        var synth = new SpeechSynthesizer { Volume = 100, Rate = -1 };
        SelectAmericanVoice(synth);
        return synth;
    }

    static void SelectAmericanVoice(SpeechSynthesizer synth)
    {
        var voices = synth.GetInstalledVoices().Where(v => v.Enabled).ToList();
        string? Pick(Func<string, bool> pred) =>
            voices.Select(v => v.VoiceInfo)
                .FirstOrDefault(i => i.Culture.Name.StartsWith("en-US", StringComparison.OrdinalIgnoreCase) && pred(i.Name))
                ?.Name;

        var name =
            Pick(n => n.IndexOf("Natural", StringComparison.OrdinalIgnoreCase) >= 0)
            ?? Pick(n => n.IndexOf("Jenny", StringComparison.OrdinalIgnoreCase) >= 0)
            ?? Pick(n => n.IndexOf("Aria", StringComparison.OrdinalIgnoreCase) >= 0)
            ?? Pick(n => n.IndexOf("Zira", StringComparison.OrdinalIgnoreCase) >= 0)
            ?? Pick(n => n.IndexOf("David", StringComparison.OrdinalIgnoreCase) >= 0)
            ?? voices.Select(v => v.VoiceInfo)
                .FirstOrDefault(i => i.Culture.Name.StartsWith("en-US", StringComparison.OrdinalIgnoreCase))
                ?.Name;

        if (!string.IsNullOrWhiteSpace(name))
        {
            try { synth.SelectVoice(name); } catch { /* keep default */ }
        }
    }

    private static Action<string>? PhraseHandler { get; set; }
}
