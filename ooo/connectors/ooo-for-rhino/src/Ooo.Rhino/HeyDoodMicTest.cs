using System;
using System.IO;
using System.Threading;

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
        HeyDoodVoice.SpeakBlocking(prompt);
        log?.Invoke("Doud: " + prompt);
        Thread.Sleep(450);

        var wav = Path.Combine(Path.GetTempPath(), "doud-mic-test.wav");
        if (!HeyDoodWhisper.RecordWav(wav, 3, out var peak) || peak < 400)
        {
            const string fail =
                "I could not get enough from the microphone. Windows Sound settings, pick your input and watch the level bar move when you talk.";
            HeyDoodVoice.SpeakBlocking(fail);
            return new HeyDoodMicTestResult
            {
                Ok = false,
                Spoken = fail,
                LogLine = peak > 0
                    ? $"Doud: mic test level too low (peak {peak}). Sound settings, Input."
                    : "Doud: mic test failed. Windows did not open the recorder.",
            };
        }

        var transcribe = HeyDoodWhisper.TranscribeWavDetailed(wav);
        var heard = transcribe.Text;
        if (string.IsNullOrWhiteSpace(heard))
        {
            const string empty =
                "The mic worked but Doud could not transcribe on this PC. Re-run the Doud voice installer, or run HeyDood MicTest again.";
            HeyDoodVoice.SpeakBlocking(empty);
            return new HeyDoodMicTestResult
            {
                Ok = false,
                Spoken = empty,
                LogLine =
                    $"Doud: mic peak {peak}, Whisper exit {transcribe.ExitCode}. Check %USERPROFILE%\\.esi\\whisper for whisper-cli.exe and DLLs.",
            };
        }

        heard = heard.Trim();
        var repeat = "I heard: " + heard;
        HeyDoodVoice.SpeakBlocking(repeat);
        return new HeyDoodMicTestResult
        {
            Ok = true,
            Heard = heard,
            Spoken = repeat,
            LogLine = "Doud: " + repeat,
        };
    }
}
