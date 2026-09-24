using System;
using System.Reflection;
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
                // The static handler closes over the latest callback via a field.
                PhraseHandler = onPhrase;
                recognized.AddEventHandler(engine, handler);
                var mode = SpeechType("System.Speech.Recognition.RecognizeMode");
                var multiple = mode?.GetField("Multiple")?.GetValue(null);
                engineType.GetMethod("RecognizeAsync")?.Invoke(engine, new[] { multiple });
                _engine = engine;
                _recognized = recognized;
                _recognizedHandler = handler;
                Volatile.Write(ref _running, 1);
            }
            catch (Exception ex)
            {
                error = "Doud voice did not start: " + ex.Message;
                Volatile.Write(ref _running, 0);
            }
        });
        thread.IsBackground = true;
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join(TimeSpan.FromSeconds(4));
        return string.IsNullOrEmpty(error) && IsRunning
            ? null
            : (string.IsNullOrEmpty(error) ? "Doud voice did not start." : error);
    }

    public static void Stop()
    {
        Volatile.Write(ref _running, 0);
        PhraseHandler = null;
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
        try { (_synth as IDisposable)?.Dispose(); } catch { /* ignore */ }
        _synth = null;
    }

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
        return Type.GetType(fullName + ", System.Speech, Version=4.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35")
            ?? Type.GetType(fullName + ", System.Speech");
    }
}
