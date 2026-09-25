using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;

namespace Ooo.Rhino;

/// <summary>
/// Local wake listener. Audio stays on this PC (Windows Speech, when present).
/// Started only by HeyDood On, never during modeling commands.
/// </summary>
internal static class HeyDoodVoice
{
    private static object? _engine;
    private static object? _synth;
    private static EventInfo? _recognized;
    private static Delegate? _recognizedHandler;
    private static Thread? _thread;
    private static readonly ManualResetEventSlim StopPump = new(false);
    private static int _running;

    public static bool IsRunning => Volatile.Read(ref _running) == 1;

    public static string? Start(Action<string> onPhrase)
    {
        Stop();
        var engineType = SpeechType("System.Speech.Recognition.SpeechRecognitionEngine");
        if (engineType is null)
        {
            Volatile.Write(ref _running, 1);
            return "Doud is on, but this PC has no Windows Speech engine. Use HeyDood Ask.";
        }

        var error = "";
        StopPump.Reset();
        var started = new ManualResetEventSlim(false);
        var thread = new Thread(() =>
        {
            try
            {
                var engine = Activator.CreateInstance(engineType);
                var dictation = SpeechType("System.Speech.Recognition.DictationGrammar");
                if (engine is null || dictation is null)
                {
                    error = "Doud could not start dictation.";
                    return;
                }
                var grammar = Activator.CreateInstance(dictation);
                engineType.GetMethod("LoadGrammar")?.Invoke(engine, new[] { grammar });
                engineType.GetMethod("SetInputToDefaultAudioDevice")?.Invoke(engine, null);
                var recognized = engineType.GetEvent("SpeechRecognized");
                if (recognized is null)
                {
                    error = "Doud could not hear results.";
                    return;
                }
                var handler = Delegate.CreateDelegate(
                    recognized.EventHandlerType!,
                    typeof(HeyDoodVoice).GetMethod(nameof(OnRecognized), BindingFlags.NonPublic | BindingFlags.Static)!);
                PhraseHandler = onPhrase;
                recognized.AddEventHandler(engine, handler);
                var mode = SpeechType("System.Speech.Recognition.RecognizeMode");
                var multiple = mode?.GetField("Multiple")?.GetValue(null);
                engineType.GetMethod("RecognizeAsync")?.Invoke(engine, new[] { multiple });
                _engine = engine;
                _recognized = recognized;
                _recognizedHandler = handler;
                Volatile.Write(ref _running, 1);
                started.Set();
                // RecognizeAsync posts results to this thread. If the thread returns, the mic goes dead.
                while (!StopPump.IsSet)
                {
                    PumpMessages();
                    Thread.Sleep(30);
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
        try { (_synth as IDisposable)?.Dispose(); } catch { /* ignore */ }
        _synth = null;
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
            var synthType = SpeechType("System.Speech.Synthesis.SpeechSynthesizer");
            if (synthType is null) return;
            _synth ??= Activator.CreateInstance(synthType);
            synthType.GetMethod("SpeakAsync", new[] { typeof(string) })?.Invoke(_synth, new object[] { text });
        }
        catch
        {
            // Command line already has the lesson.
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
