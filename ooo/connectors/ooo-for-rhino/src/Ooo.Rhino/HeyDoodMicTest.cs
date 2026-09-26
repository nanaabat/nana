using System;
using System.IO;

namespace Ooo.Rhino;

/// <summary>
/// Siri-style mic check: one short clip, Whisper, then Doud repeats what it heard.
/// </summary>
internal readonly struct HeyDoodMicTestResult
{
    public bool Ok { get; init; }
    public string Heard { get; init; }
    public string Spoken { get; init; }
    public string? LogLine { get; init; }
}

internal static class HeyDoodMicTest
{
    public static HeyDoodMicTestResult Run(Action<string>? log = null)
    {
        var ready = HeyDoodWhisper.Ensure(log);
        if (ready is not null)
        {
            return new HeyDoodMicTestResult
            {
                Ok = false,
                Spoken = ready,
                LogLine = "Doud: " + ready,
            };
        }

        const string prompt = "Listening for three seconds. Say hey doud, or anything.";
        HeyDoodVoice.Speak(prompt);
        log?.Invoke("Doud: " + prompt);

        var wav = Path.Combine(Path.GetTempPath(), "doud-mic-test.wav");
        if (!HeyDoodWhisper.RecordWav(wav, 3))
        {
            const string fail =
                "I could not open your microphone. In Windows Settings, allow the microphone for desktop apps, then try again.";
            HeyDoodVoice.Speak(fail);
            return new HeyDoodMicTestResult
            {
                Ok = false,
                Spoken = fail,
                LogLine = "Doud: mic test failed. Windows did not open the recorder.",
            };
        }

        var heard = HeyDoodWhisper.TranscribeWav(wav);
        if (string.IsNullOrWhiteSpace(heard))
        {
            const string empty =
                "I did not hear anything. Check the mic, then run HeyDood MicTest again.";
            HeyDoodVoice.Speak(empty);
            return new HeyDoodMicTestResult
            {
                Ok = false,
                Spoken = empty,
                LogLine = "Doud: mic test heard silence.",
            };
        }

        heard = heard.Trim();
        var repeat = "I heard: " + heard;
        HeyDoodVoice.Speak(repeat);
        return new HeyDoodMicTestResult
        {
            Ok = true,
            Heard = heard,
            Spoken = repeat,
            LogLine = "Doud: " + repeat,
        };
    }
}
