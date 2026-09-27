namespace Ooo.Client;

/// <summary>User-facing STT failure lines (Rhino, Illustrator, tests).</summary>
public static class HeyDoodSttMessages
{
    public const string QuietClip =
        "Doud: that clip was quiet. Hold push-to-talk and speak toward the mic.";

    public const string MissingWhisper =
        "Doud could not find Whisper on this PC. Re-run the Doud voice installer or use HeyDood Ask.";

    public const string MicRecordFailed =
        "Doud: could not record from the mic. In Windows Settings, allow the microphone for desktop apps, then HeyDood MicTest.";

    public static string EmptyTranscript(int whisperExitCode) =>
        whisperExitCode switch
        {
            -2 => "Doud: speech recognition timed out. Try a shorter phrase.",
            _ => "Doud heard audio but could not make out words. Try again, a bit louder.",
        };

    /// <param name="whisperExitCode">-1 missing tools, -2 timeout, else process exit.</param>
    /// <param name="peakSample">0 when no usable audio.</param>
    public static string DescribeFailure(int whisperExitCode, int peakSample)
    {
        if (whisperExitCode == -1) return MissingWhisper;
        if (peakSample < 200) return QuietClip;
        return EmptyTranscript(whisperExitCode);
    }
}
