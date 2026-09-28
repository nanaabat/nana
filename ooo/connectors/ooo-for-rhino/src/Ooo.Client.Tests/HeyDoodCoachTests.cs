using System;
using Ooo.Client;
using Xunit;

namespace Ooo.Client.Tests;

public sealed class HeyDoodCoachTests
{
    [Fact]
    public void Turn_phrases_and_named_commands_are_actions()
    {
        Assert.Equal("my-turn", HeyDoodCoach.Coach("rhino", "dude, my turn").Action);
        Assert.Equal("my-turn", HeyDoodCoach.Coach("rhino", "my turn, dude").Action);
        Assert.False(HeyDoodCoach.Coach("rhino", "your turn").Heard);
        Assert.Equal("your-turn", HeyDoodCoach.Coach("rhino", "dude, your turn").Action);
        Assert.Equal("your-turn", HeyDoodCoach.Coach("rhino", "your turn, dude").Action);
        Assert.Equal("connect", HeyDoodCoach.Coach("rhino", "hey doud, connect").Action);
        var seal = HeyDoodCoach.Coach("rhino", "hey dude, seal");
        Assert.Equal("seal", seal.Action);
        Assert.False(seal.ExecutesGeometry);
        var land = HeyDoodCoach.Coach("rhino", "dude land here");
        Assert.Equal("land", land.Action);
        Assert.True(land.ExecutesGeometry);
        Assert.Equal("", HeyDoodCoach.Coach("rhino", "hey dood how do I seal").Action);
        Assert.Equal("", HeyDoodCoach.Coach("rhino", "dude fix this").Action);
        Assert.True(HeyDoodCoach.Coach("rhino", "duuuude show me extrude").Heard);
        Assert.Equal("status", HeyDoodCoach.Coach("rhino", "hey doud, where am I").Action);
        var status = HeyDoodCoach.StatusSpeak(new HeyDoodCoach.WorkContext
        {
            VaultTitle = "Microhome", SheetName = "plan.3dm", LastSeal = "Roof pitch", MomentCount = 2, RecentMoments = new[] { "Move 1 object" },
        });
        Assert.Contains("Microhome", status);
        Assert.Contains("plan.3dm", status);
        Assert.Contains("Roof pitch", status);
        Assert.Contains("Move 1 object", status);
        Assert.Contains("Not connected", HeyDoodCoach.StatusSpeak(null));
        Assert.True(HeyDoodCoach.ReadUnlock("{\"buddy\":\"voice\"}"));
        Assert.False(HeyDoodCoach.ReadUnlock("{\"buddy\":\"quiet\"}"));
        Assert.True(HeyDoodCoach.ReadUxConsent("{\"opted_in\":true}"));
        Assert.False(HeyDoodCoach.ReadUxConsent("{\"opted_in\":false}"));
    }

    [Fact]
    public void Call_name_intro_asks_then_remembers()
    {
        var profile = new HeyDoodCoach.CallNameProfile();
        var ask = HeyDoodCoach.TryCallNameIntro(profile, "hey dood", "rhino");
        Assert.NotNull(ask);
        Assert.Equal("Hey, what may I call you?", ask!.Lesson.Speak);
        Assert.True(ask.Patch?.AwaitingCallName);
        profile = new HeyDoodCoach.CallNameProfile { AwaitingCallName = true };
        var named = HeyDoodCoach.TryCallNameIntro(profile, "Nana", "rhino");
        Assert.NotNull(named);
        Assert.Contains("Nana", named!.Lesson.Speak);
        Assert.Equal("Nana", named.Patch?.CallName);
        Assert.False(named.Patch?.AwaitingCallName);
        Assert.Null(HeyDoodCoach.TryCallNameIntro(
            new HeyDoodCoach.CallNameProfile { CallName = "Sam" }, "hey dood", "rhino"));
        var glued = HeyDoodCoach.TryCallNameIntro(new HeyDoodCoach.CallNameProfile(), "hey dood Nana", "rhino");
        Assert.Equal("Nana", glued!.Patch?.CallName);
        var queued = HeyDoodCoach.TryCallNameIntro(new HeyDoodCoach.CallNameProfile(), "hey dood show me extrude", "rhino");
        Assert.Equal("Hey, what may I call you?", queued!.Lesson.Speak);
        Assert.Equal("hey dood show me extrude", queued.Patch?.PendingUtterance);
        var after = HeyDoodCoach.TryCallNameIntro(
            new HeyDoodCoach.CallNameProfile { AwaitingCallName = true, PendingUtterance = "hey dood show me extrude" },
            "Nana",
            "rhino");
        Assert.Equal("hey dood show me extrude", after!.FollowUp);
        var reask = HeyDoodCoach.TryCallNameIntro(
            new HeyDoodCoach.CallNameProfile { AwaitingCallName = true }, "hey dood", "rhino");
        Assert.Equal("Hey, what may I call you?", reask!.Lesson.Speak);
        var notCmd = HeyDoodCoach.TryCallNameIntro(
            new HeyDoodCoach.CallNameProfile { AwaitingCallName = true }, "connect", "rhino");
        Assert.True(string.IsNullOrEmpty(notCmd!.Patch?.CallName));
        var renamed = HeyDoodCoach.TryCallNameIntro(
            new HeyDoodCoach.CallNameProfile { CallName = "Sam" }, "hey dood call me Nana", "rhino");
        Assert.Equal("Nana", renamed!.Patch?.CallName);
        Assert.Equal("Nana, type ExtrudeCrv.", HeyDoodCoach.Address("Type ExtrudeCrv.", "Nana"));
    }

    [Fact]
    public void Junk_call_names_are_rejected()
    {
        var awaiting = new HeyDoodCoach.CallNameProfile { AwaitingCallName = true };
        foreach (var junk in new[] { "I", "i", "a", "the", "hey", "i did not", "", " " })
        {
            var row = HeyDoodCoach.TryCallNameIntro(awaiting, junk, "rhino");
            Assert.NotNull(row);
            Assert.True(string.IsNullOrEmpty(row!.Patch?.CallName));
            Assert.DoesNotContain("Hey, I.", row.Lesson.Speak);
            Assert.Contains("What may I call you", row.Lesson.Speak);
        }
        var kept = HeyDoodCoach.TryCallNameIntro(awaiting, "Nana", "rhino");
        Assert.Equal("Nana", kept!.Patch?.CallName);
    }

    [Fact]
    public void Listen_prompt_stays_spelled_doud_and_audio_says_dude()
    {
        Assert.Contains("hey doud", HeyDoodSttMessages.ListenPrompt);
        Assert.DoesNotContain("hey dude", HeyDoodSttMessages.ListenPrompt);
        var audio = HeyDoodCoach.PronounceForSpeech(HeyDoodSttMessages.ListenPrompt);
        Assert.Equal("Listening for three seconds. Say hey dude, or anything.", audio);
        Assert.DoesNotContain("Doud", HeyDoodCoach.PronounceForSpeech("Open Doud."));
        Assert.Contains("dude", HeyDoodCoach.PronounceForSpeech("Open Doud."));
    }

    [Fact]
    public void Quiet_clip_does_not_dispatch_and_unknown_questions_want_vision()
    {
        Assert.False(HeyDoodSttMessages.ShouldDispatchTranscript(80, "hey doud"));
        Assert.False(HeyDoodSttMessages.ShouldDispatchTranscript(900, " "));
        Assert.True(HeyDoodSttMessages.ShouldDispatchTranscript(900, "hey doud extrude"));
        Assert.True(HeyDoodSttMessages.IsMicFailureLine(HeyDoodSttMessages.QuietClip));
        Assert.False(HeyDoodCoach.WantsVision(HeyDoodCoach.Coach("rhino", "hey doud, connect")));
        Assert.False(HeyDoodCoach.WantsVision(HeyDoodCoach.Coach("rhino", "hey dood how do I extrude")));
        Assert.True(HeyDoodCoach.WantsVision(HeyDoodCoach.Coach("rhino", "hey dood what is this fillet")));
        Assert.Contains("cannot see the screen", HeyDoodCoach.WithVisionFallback("Type the command."));
    }

    [Fact]
    public void Dood_and_dude_wake_the_teacher()
    {
        var dood = HeyDoodCoach.Coach("rhino", "dood");
        Assert.True(dood.Heard);
        Assert.Equal("stuck", dood.Id);
        Assert.False(dood.ExecutesGeometry);
        var dude = HeyDoodCoach.Coach("rhino", "hey dude how do I extrude");
        Assert.Equal("rhino-extrude-crv", dude.Id);
        Assert.False(dude.ExecutesGeometry);
    }

    [Fact]
    public void Vision_json_cannot_edit_geometry()
    {
        var lesson = HeyDoodCoach.ParseVision("rhino", """
            {"speak":"Look at the gumball.","steps":["Click it"],"mark":{"kind":"arrow","nx":2,"ny":-1,"label":"Gumball"},"executes_geometry":true}
            """);
        Assert.NotNull(lesson);
        Assert.False(lesson!.ExecutesGeometry);
        Assert.Equal(1, lesson.Draw!.Nx);
        Assert.Equal(0, lesson.Draw.Ny);
        Assert.Null(HeyDoodCoach.ParseVision("rhino", "{}"));
    }

    [Fact]
    public void Hey_dood_extrude_points_at_the_command_line()
    {
        var lesson = HeyDoodCoach.Coach("rhino", "hey dood how do I extrude");
        Assert.True(lesson.Heard);
        Assert.Equal("rhino-extrude-crv", lesson.Id);
        Assert.Equal("corpus", lesson.Reason);
        Assert.False(lesson.ExecutesGeometry);
        Assert.NotNull(lesson.Draw);
        Assert.Equal("arrow", lesson.Draw!.Kind);
        Assert.Contains("ExtrudeCrv", lesson.Speak);
    }

    [Fact]
    public void Tool_corpus_matches_golden_sketch_and_host()
    {
        Assert.True(HeyDoodToolLessons.CorpusCount() >= 18);
        Assert.Equal("rhino-line", HeyDoodCoach.Coach("rhino", "hey dude how do I sketch a line").Id);
        Assert.Equal("ill-pen", HeyDoodCoach.Coach("illustrator", "dood show me the pen tool").Id);
        Assert.Equal("rhino-interp-crv", HeyDoodToolLessons.Match("rhino", "interpcrv silhouette")!.Id);
        Assert.Null(HeyDoodToolLessons.Match("rhino", "totally unknown widget"));
    }

    [Fact]
    public void Do_this_teaches_and_does_not_run_geometry()
    {
        var lesson = HeyDoodCoach.Coach("rhino", "dood do this boolean");
        Assert.True(lesson.Heard);
        Assert.Equal("do", lesson.Reason);
        Assert.Equal("rhino-boolean", lesson.Id);
        Assert.False(lesson.ExecutesGeometry);
        Assert.Contains("will not change", lesson.Speak);
    }

    [Fact]
    public void Illustrator_pen_points_at_the_toolbar()
    {
        var lesson = HeyDoodCoach.Coach("illustrator", "dood show me how to use the pen");
        Assert.Equal("ill-pen", lesson.Id);
        Assert.Equal("illustrator", lesson.Host);
        Assert.False(lesson.ExecutesGeometry);
        Assert.Equal("Pen tool", lesson.Draw!.Label);
    }

    [Fact]
    public void Sketch_lessons_never_run_geometry()
    {
        var line = HeyDoodCoach.Coach("rhino", "hey dude how do I sketch a line");
        Assert.Equal("rhino-line", line.Id);
        Assert.False(line.ExecutesGeometry);
        Assert.Contains("Line", line.Speak);
        var curve = HeyDoodCoach.Coach("illustrator", "dude show me how to draw a curve");
        Assert.Equal("ill-curve-handles", curve.Id);
        Assert.False(curve.ExecutesGeometry);
    }

    [Fact]
    public void Unlock_file_defaults_protected()
    {
        Assert.False(HeyDoodCoach.ReadUnlock(null));
        Assert.False(HeyDoodCoach.ReadUnlock(""));
        Assert.False(HeyDoodCoach.ReadUnlock("{"));
        Assert.False(HeyDoodCoach.ReadUnlock("{\"unlock\":false}"));
        Assert.True(HeyDoodCoach.ReadUnlock("{\"unlock\":true}"));
        Assert.Equal("1.8.52", HeyDoodCoach.ProtectedDoodVersion);
    }

    [Fact]
    public void Mic_ok_merge_preserves_profile()
    {
        var merged = HeyDoodCoach.MergeMicOkJson("{\"buddy\":\"voice\"}");
        Assert.Contains("mic_ok", merged);
        Assert.Contains("voice", merged);
    }

    [Fact]
    public void Stt_failure_copy_distinguishes_cases()
    {
        Assert.Contains("Whisper", HeyDoodSttMessages.MissingWhisper);
        Assert.Contains("quiet", HeyDoodSttMessages.QuietClip, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Win+D", HeyDoodSttMessages.QuietClip, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("push-to-talk", HeyDoodSttMessages.QuietClip, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HeyDoodSttMessages.MissingWhisper, HeyDoodSttMessages.DescribeFailure(-1, 900));
        Assert.Equal(HeyDoodSttMessages.QuietClip, HeyDoodSttMessages.DescribeFailure(0, 100));
        Assert.Contains("words", HeyDoodSttMessages.DescribeFailure(1, 900));
    }

    [Fact]
    public void Ptt_chord_parses_ctrl_shift_space_and_migrates_show_desktop()
    {
        Assert.Equal("Ctrl+Shift+Space", HeyDoodPttChord.DefaultChord);
        Assert.Equal("Ctrl+Alt+Space", HeyDoodPttChord.DefaultFallbacks[0]);
        Assert.Equal("Ctrl+Shift+D", HeyDoodPttChord.DefaultFallbacks[1]);
        Assert.DoesNotContain("Win+D", HeyDoodPttChord.DefaultFallbacks);

        Assert.True(HeyDoodPttChord.TryParse("Ctrl+Shift+Space", out var space));
        Assert.Contains(HeyDoodPttChord.VkControl, space);
        Assert.Contains(HeyDoodPttChord.VkShift, space);
        Assert.Contains(HeyDoodPttChord.VkSpace, space);
        Assert.DoesNotContain(HeyDoodPttChord.VkLwin, space);

        Assert.True(HeyDoodPttChord.TryParse("Ctrl+Alt+Space", out var altSpace));
        Assert.Contains(HeyDoodPttChord.VkMenu, altSpace);
        Assert.Contains(HeyDoodPttChord.VkSpace, altSpace);

        Assert.True(HeyDoodPttChord.TryParse("Ctrl+Shift+D", out var shiftD));
        Assert.Contains((int)'D', shiftD);
        Assert.False(HeyDoodPttChord.TryParse("not a chord", out _));

        Assert.True(HeyDoodPttChord.IsRetiredShowDesktop("Win+D"));
        Assert.True(HeyDoodPttChord.IsRetiredShowDesktop("Windows+D"));
        Assert.True(HeyDoodPttChord.IsRetiredShowDesktop("show desktop"));
        Assert.False(HeyDoodPttChord.IsRetiredShowDesktop("Ctrl+Shift+Space"));
        Assert.Equal("Ctrl+Shift+Space", HeyDoodPttChord.MigrateStoredChord("Win+D"));
        Assert.Equal("Ctrl+Alt+H", HeyDoodPttChord.MigrateStoredChord("Ctrl+Alt+H"));
        Assert.True(HeyDoodPttChord.ShouldResetFallbacks(new[] { "Win+Shift+D", "Ctrl+Shift+D" }));
        Assert.False(HeyDoodPttChord.ShouldResetFallbacks(new[] { "Ctrl+Alt+H" }));
    }
}
