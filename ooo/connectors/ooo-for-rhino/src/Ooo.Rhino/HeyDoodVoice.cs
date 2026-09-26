using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Speech.Synthesis;
using System.Threading;

namespace Ooo.Rhino;

/// <summary>
/// Local wake listener. Whisper transcribes on this PC. Speaking uses Windows SAPI.
/// Started only by HeyDood On, never during modeling commands.
/// </summary>
internal static class HeyDoodVoice
{
    private static object? _engine;
    private static SpeechSynthesizer? _synth;
    private static long _lastListenHintTicks;
    private static EventInfo? _recognized;
    private static Delegate? _recognizedHandler;
    private static Thread? _thread;
    private static readonly ManualResetEventSlim StopPump = new(false);
    private static int _running;

    public static bool IsRunning => Volatile.Read(ref _running) == 1;

    public static string? Start(Action<string> onPhrase)
    {
        Stop();
        var ready = HeyDoodWhisper.Ensure(OooLog.Line);
        if (ready is not null) return ready;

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
                    if (!HeyDoodWhisper.RecordWav(wav, 5))
                    {
                        MaybeListenHint("Doud: could not record from the mic. In Windows Settings, allow the microphone for desktop apps, then HeyDood MicTest.");
                        Thread.Sleep(500);
                        continue;
                    }
                    var text = HeyDoodWhisper.TranscribeWav(wav);
                    if (string.IsNullOrWhiteSpace(text) || StopPump.IsSet)
                    {
                        MaybeListenHint("Doud: that clip was quiet. Speak toward the mic, then say hey doud.");
                        continue;
                    }
                    var handler = PhraseHandler;
                    if (handler is null) continue;
                    global::Rhino.RhinoApp.InvokeOnUiThread(new Action(() =>
                    {
                        try { handler(text); } catch { /* teacher must not throw into Rhino */ }
                    }));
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
                DisposeEngine();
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
        StopPump.Set();
        var thread = _thread;
        if (thread is not null && thread.IsAlive && Thread.CurrentThread != thread)
            thread.Join(TimeSpan.FromSeconds(2));
        _thread = null;
        try { _synth?.Dispose(); } catch { /* ignore */ }
        _synth = null;
    }

    static void MaybeListenHint(string line)
    {
        var now = DateTime.UtcNow.Ticks / TimeSpan.TicksPerMillisecond;
        if (now - _lastListenHintTicks < 15000) return;
        _lastListenHintTicks = now;
        OooLog.Line(line);
    }

    static void DisposeEngine()
    {
        var engine = _engine;
        _engine = null;
        if (engine is not null && _recognized is not null && _recognizedHandler is not null)
        {
            try { _recognized.RemoveEventHandler(engine, _recognizedHandler); } catch { /* ignore */ }
        }
        _recognized = null;
        _recognizedHandler = null;
        try { engine?.GetType().GetMethod("RecognizeAsyncCancel")?.Invoke(engine, null); } catch { /* ignore */ }
        try { (engine as IDisposable)?.Dispose(); } catch { /* ignore */ }
        Volatile.Write(ref _running, 0);
    }

    static void PumpMessages()
    {
        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows)) return;
        while (PeekMessage(out var msg, IntPtr.Zero, 0, 0, 1))
        {
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct NativeMsg
    {
        public IntPtr Hwnd;
        public uint Message;
        public IntPtr WParam;
        public IntPtr LParam;
        public uint Time;
        public int X;
        public int Y;
    }

    [DllImport("user32.dll")]
    static extern bool PeekMessage(out NativeMsg lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);

    [DllImport("user32.dll")]
    static extern bool TranslateMessage(ref NativeMsg lpMsg);

    [DllImport("user32.dll")]
    static extern IntPtr DispatchMessage(ref NativeMsg lpMsg);

    public static void Speak(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        try
        {
            _synth ??= CreateSynth();
            _synth.SpeakAsyncCancelAll();
            _synth.SpeakAsync(text);
        }
        catch
        {
            SpeakBlocking(text);
        }
    }

    /// <summary>Mic test and boot prompts: must be audible (sync, STA thread, SAPI fallback).</summary>
    public static void SpeakBlocking(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        try
        {
            _synth ??= CreateSynth();
            _synth.SpeakAsyncCancelAll();
            _synth.SetOutputToDefaultAudioDevice();
            _synth.Speak(text);
            return;
        }
        catch
        {
            /* fall through */
        }

        try
        {
            var synthType = Type.GetTypeFromProgID("SAPI.SpVoice");
            if (synthType is null) return;
            var voice = Activator.CreateInstance(synthType);
            TrySelectSpVoice(voice, synthType);
            synthType.InvokeMember("Speak", BindingFlags.InvokeMethod, null, voice, new object[] { text, 0 });
        }
        catch
        {
            // Command line already has the lesson.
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
                if (desc.Contains("Natural", StringComparison.OrdinalIgnoreCase)
                    || desc.Contains("Jenny", StringComparison.OrdinalIgnoreCase)
                    || desc.Contains("Zira", StringComparison.OrdinalIgnoreCase))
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
            Pick(n => n.Contains("Natural", StringComparison.OrdinalIgnoreCase))
            ?? Pick(n => n.Contains("Jenny", StringComparison.OrdinalIgnoreCase))
            ?? Pick(n => n.Contains("Aria", StringComparison.OrdinalIgnoreCase))
            ?? Pick(n => n.Contains("Zira", StringComparison.OrdinalIgnoreCase))
            ?? Pick(n => n.Contains("David", StringComparison.OrdinalIgnoreCase))
            ?? voices.Select(v => v.VoiceInfo)
                .FirstOrDefault(i => i.Culture.Name.StartsWith("en-US", StringComparison.OrdinalIgnoreCase))
                ?.Name;

        if (!string.IsNullOrWhiteSpace(name))
        {
            try { synth.SelectVoice(name); } catch { /* keep default */ }
        }
    }

    private static Action<string>? PhraseHandler { get; set; }

    private static void OnRecognized(object? sender, EventArgs e)
    {
        if (!IsRunning || PhraseHandler is null) return;
        try
        {
            var result = e.GetType().GetProperty("Result")?.GetValue(e);
            var text = result?.GetType().GetProperty("Text")?.GetValue(result) as string;
            if (string.IsNullOrWhiteSpace(text)) return;
            var handler = PhraseHandler;
            if (handler is null) return;
            global::Rhino.RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                try { handler(text); } catch { /* teacher must not throw into Rhino */ }
            }));
        }
        catch
        {
            // Ignore a bad recognition event.
        }
    }

    private static Type? SpeechType(string fullName)
    {
        var dir = Path.GetDirectoryName(typeof(HeyDoodVoice).Assembly.Location);
        if (!string.IsNullOrEmpty(dir))
        {
            var dll = Path.Combine(dir, "System.Speech.dll");
            if (File.Exists(dll))
            {
                try { Assembly.LoadFrom(dll); } catch { /* fall through to the GAC */ }
            }
        }
        try { Assembly.Load("System.Speech"); } catch { /* net48 GAC or missing */ }
        return Type.GetType(fullName + ", System.Speech, Version=8.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35")
            ?? Type.GetType(fullName + ", System.Speech, Version=4.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35")
            ?? Type.GetType(fullName + ", System.Speech");
    }
}
