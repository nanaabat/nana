using System;
using System.Collections.Generic;
using System.Linq;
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
        Assert.Null(lesson.Suggest);
        Assert.Null(HeyDoodCoach.ParseVision("rhino", "{}"));
        var suggested = HeyDoodCoach.ParseVision("rhino", """
            {"speak":"What if we lift this side?","suggest":{"label":"Lift this side","stroke":[[0.2,0.6],[1.4,-0.2],[0.8,0.35]]},"executes_geometry":true}
            """);
        Assert.NotNull(suggested);
        Assert.False(suggested!.ExecutesGeometry);
        Assert.Equal("Lift this side", suggested.Suggest!.Label);
        Assert.Equal(3, suggested.Suggest.Stroke.Count);
        Assert.Equal(1, suggested.Suggest.Stroke[1].Nx);
        Assert.Equal(0, suggested.Suggest.Stroke[1].Ny);
        Assert.Null(HeyDoodCoach.ParseVision("rhino", """{"speak":"No shape.","suggest":{"stroke":[[0.5,0.5]]}}""")!.Suggest);
        Assert.Equal("next", lesson.Job);
        var stuck = HeyDoodCoach.ParseVision("rhino", """{"speak":"Try a deeper curve.","job":"stuck"}""");
        Assert.Equal("stuck", stuck!.Job);
    }

    [Fact]
    public void History_and_stroke_make_a_guess_without_a_mesh()
    {
        var pointer = HeyDoodCoach.ClassifyStroke(new[]
        {
            new HeyDoodCoach.SketchPoint { Nx = 0.40, Ny = 0.40 },
            new HeyDoodCoach.SketchPoint { Nx = 0.43, Ny = 0.44 },
        });
        var idea = HeyDoodCoach.ClassifyStroke(new[]
        {
            new HeyDoodCoach.SketchPoint { Nx = 0.10, Ny = 0.20 },
            new HeyDoodCoach.SketchPoint { Nx = 0.40, Ny = 0.70 },
            new HeyDoodCoach.SketchPoint { Nx = 0.80, Ny = 0.30 },
        });
        Assert.Equal("pointer", pointer);
        Assert.Equal("idea", idea);
        var doing = HeyDoodCoach.GuessDoing(
            "On the canvas: 4 curves. Selected: 1 curve.",
            new[] { "Extrude 2 curves", "Move 1 object" },
            "Roof pitch",
            idea);
        Assert.Contains("Roof pitch", doing);
        Assert.Contains("Extrude 2 curves", doing);
        Assert.Contains("open idea", doing);
        Assert.Equal("accept", HeyDoodCoach.IdeaReply("dude, yes"));
        Assert.Equal("reject", HeyDoodCoach.IdeaReply("nope"));
        Assert.Equal("", HeyDoodCoach.IdeaReply("extrude"));
        Assert.Equal("stuck", HeyDoodCoach.ResolveJob("make", "idea", "what if we lift it"));
        Assert.Equal("make", HeyDoodCoach.ResolveJob("next", "pointer", "this"));
        Assert.Contains("Roof pitch", HeyDoodCoach.SpeakWithGuess("Try this.", doing, "stuck"));
        Assert.Equal("ggml-small.bin", HeyDoodCoach.PickEarModel(true, true, true));
        Assert.Equal("ggml-base.en.bin", HeyDoodCoach.PickEarModel(false, true, true));
        Assert.Equal("", HeyDoodCoach.PickEarModel(false, false, false));
        var spoken = HeyDoodCoach.SplitForSpeech(
            "Draw that idea yourself on the canvas so we can see the form. " +
            "The curve stays yours, and I will not change the file while we figure this out together. " +
            "When the shape looks right, seal that moment on the sheet.");
        Assert.True(spoken.Count >= 2);
        Assert.StartsWith("Draw that idea", spoken[0]);
        Assert.Single(HeyDoodCoach.SplitForSpeech("Yes."));
        Assert.False(HeyDoodCoach.HandoffLesson("rhino").ExecutesGeometry);
    }

    [Fact]
    public void Pointer_tool_streamline_and_eraser_stay_on_chrome()
    {
        var longStroke = new[]
        {
            new HeyDoodCoach.SketchPoint { Nx = 0.10, Ny = 0.10 },
            new HeyDoodCoach.SketchPoint { Nx = 0.40, Ny = 0.20 },
            new HeyDoodCoach.SketchPoint { Nx = 0.70, Ny = 0.55 },
            new HeyDoodCoach.SketchPoint { Nx = 0.90, Ny = 0.80 },
        };
        Assert.Equal("idea", HeyDoodCoach.ClassifyStroke(longStroke));
        Assert.Equal("idea", HeyDoodCoach.ClassifyStroke(longStroke, "pen"));
        Assert.Equal("pointer", HeyDoodCoach.ClassifyStroke(longStroke, "pointer"));
        Assert.Equal("", HeyDoodCoach.ClassifyStroke(longStroke, "eraser"));
        var closed = new[]
        {
            new HeyDoodCoach.SketchPoint { Nx = 0.20, Ny = 0.20 },
            new HeyDoodCoach.SketchPoint { Nx = 0.80, Ny = 0.20 },
            new HeyDoodCoach.SketchPoint { Nx = 0.80, Ny = 0.80 },
            new HeyDoodCoach.SketchPoint { Nx = 0.22, Ny = 0.22 },
        };
        Assert.Equal("closed", HeyDoodCoach.ClassifyStroke(closed, "pen"));
        Assert.Equal("idea", HeyDoodCoach.ClassifyTurn(new[]
        {
            new HeyDoodCoach.ChromeMark { Points = longStroke.ToList(), Tool = "pen" },
            new HeyDoodCoach.ChromeMark
            {
                Points = new List<HeyDoodCoach.SketchPoint>
                {
                    new() { Nx = 0.50, Ny = 0.50 },
                    new() { Nx = 0.90, Ny = 0.90 },
                },
                Tool = "pointer",
            },
        }));
        Assert.Equal("pointer", HeyDoodCoach.ClassifyTurn(new[]
        {
            new HeyDoodCoach.ChromeMark { Points = longStroke.ToList(), Tool = "pointer" },
        }));
        Assert.Equal("make", HeyDoodCoach.ResolveJob("stuck", HeyDoodCoach.ClassifyStroke(longStroke, "pointer"), "this"));
        Assert.Equal("stuck", HeyDoodCoach.ResolveJob("make", HeyDoodCoach.ClassifyStroke(longStroke, "pen"), "look"));

        var zig = HeyDoodCoach.Streamline(new[]
        {
            new HeyDoodCoach.SketchPoint { Nx = 0, Ny = 0 },
            new HeyDoodCoach.SketchPoint { Nx = 1, Ny = 1 },
            new HeyDoodCoach.SketchPoint { Nx = 0, Ny = 0 },
            new HeyDoodCoach.SketchPoint { Nx = 1, Ny = 1 },
        }, 1);
        Assert.Equal(0, zig[0].Nx);
        Assert.Equal(1, zig[^1].Ny);
        Assert.True(zig[1].Ny < 1);

        var suggestion = new List<HeyDoodCoach.SketchPoint>
        {
            new() { Nx = 40, Ny = 0 },
            new() { Nx = 50, Ny = 10 },
        };
        var erased = HeyDoodCoach.EraseStrokes(new[]
        {
            new HeyDoodCoach.ChromeMark
            {
                Tool = "pen",
                Width = 4,
                Points = new List<HeyDoodCoach.SketchPoint>
                {
                    new() { Nx = 100, Ny = 100 },
                    new() { Nx = 140, Ny = 100 },
                },
            },
            new HeyDoodCoach.ChromeMark
            {
                Tool = "pointer",
                Width = 8,
                Points = new List<HeyDoodCoach.SketchPoint>
                {
                    new() { Nx = 0, Ny = 0 },
                    new() { Nx = 10, Ny = 0 },
                    new() { Nx = 20, Ny = 0 },
                    new() { Nx = 30, Ny = 0 },
                    new() { Nx = 40, Ny = 0 },
                    new() { Nx = 50, Ny = 0 },
                    new() { Nx = 60, Ny = 0 },
                    new() { Nx = 70, Ny = 0 },
                    new() { Nx = 80, Ny = 0 },
                },
            },
        }, new[] { new HeyDoodCoach.SketchPoint { Nx = 40, Ny = 0 } }, 3);
        Assert.Equal(3, erased.Count);
        Assert.Equal(2, erased[0].Points.Count);
        Assert.Equal("pen", erased[0].Tool);
        Assert.Equal("pointer", erased[1].Tool);
        Assert.Equal(2, suggestion.Count);
        Assert.Equal(40, suggestion[0].Nx);
        Assert.False(HeyDoodCoach.HandoffLesson("illustrator").ExecutesGeometry);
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

    [Fact]
    public void How_to_shows_one_step_and_the_learner_stays_local()
    {
        var full = HeyDoodCoach.Coach("rhino", "hey dood how do I extrude");
        full.ExecutesGeometry = true;
        var first = HeyDoodCoach.PresentHowTo(full, null, "hey dood how do I extrude");
        Assert.Single(first.Lesson.Steps);
        Assert.False(first.Lesson.ExecutesGeometry);
        Assert.NotNull(first.Lesson.Draw);
        Assert.Equal("arrow", first.Lesson.Draw!.Kind);
        Assert.Contains("There is a next step", first.Lesson.Speak);
        Assert.DoesNotContain("BothSides", first.Lesson.Speak);
        Assert.Contains("ExtrudeCrv", first.Lesson.Next);
        Assert.DoesNotContain("\u2014", first.Lesson.Speak);

        var again = HeyDoodCoach.PresentHowTo(full, first.Note, "again");
        Assert.Equal(1, again.Note.Step);
        Assert.Equal("again", again.Note.Outcome);
        Assert.Contains("ExtrudeCrv", again.Lesson.Speak);
        Assert.Contains("Last how-to:", again.Line);
        Assert.Contains("they asked again", again.Line);
        Assert.Contains("Extrude", again.Line);
        Assert.False(again.Lesson.ExecutesGeometry);
        Assert.True(again.Line.Length <= HeyDoodCoach.HowToLineMax);

        var mid = HeyDoodCoach.PresentHowTo(full, again.Note, "again");
        var last = HeyDoodCoach.PresentHowTo(full, mid.Note, "again");
        Assert.Equal(mid.Note.Step, last.Note.Step);
        Assert.Contains("Same step", last.Lesson.Speak);
        Assert.Contains("last step", last.Lesson.Speak);

        var wrong = HeyDoodCoach.PresentHowTo(full, first.Note, "wrong");
        Assert.Equal(0, wrong.Note.Step);
        Assert.Equal("wrong", wrong.Note.Outcome);
        Assert.Contains("Same step", wrong.Lesson.Speak);
        Assert.DoesNotContain("BothSides", wrong.Lesson.Speak);
        Assert.False(wrong.Lesson.ExecutesGeometry);

        var note = first.Note;
        for (var i = 0; i < 12; i++)
            note = HeyDoodCoach.PresentHowTo(full, note, "wrong").Note;
        Assert.Equal(HeyDoodCoach.HowToCountCap, note.Count);

        var stored = HeyDoodCoach.WriteHowTo(new HeyDoodCoach.HowToNote
        {
            Command = "ExtrudeCrv",
            Id = "rhino-extrude-crv",
            Step = 1,
            Outcome = "again",
            Count = 99,
        });
        Assert.DoesNotContain("speech", stored);
        Assert.DoesNotContain("mesh", stored);
        Assert.DoesNotContain("screenshot", stored);
        Assert.Equal(HeyDoodCoach.HowToCountCap, HeyDoodCoach.ReadHowTo(stored).Count);
        var wide = HeyDoodCoach.HowToLine(new HeyDoodCoach.HowToNote
        {
            Command = new string('A', 80),
            Outcome = "again",
        });
        Assert.True(wide.Length <= HeyDoodCoach.HowToLineMax);
        Assert.DoesNotContain(new string('A', 41), wide);

        var pen = HeyDoodCoach.PresentHowTo(
            HeyDoodCoach.Coach("illustrator", "dood show me how to use the pen"),
            null,
            "dood show me how to use the pen");
        Assert.Single(pen.Lesson.Steps);
        Assert.False(pen.Lesson.ExecutesGeometry);
        Assert.Equal("Pen tool", pen.Lesson.Draw!.Label);
    }
}
