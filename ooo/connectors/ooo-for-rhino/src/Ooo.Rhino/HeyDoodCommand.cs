using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Doud: the voice and visual side of Dood inside Rhino.
/// Wakes only when ~/.esi/hey-dood.json says unlock true
/// or the install was stamped buddy "voice". No welcome line. Talks only after a wake.
/// Never Lands by itself and never edits geometry. Named commands run the same
/// typed command path (DoodConnect, DoodSeal, Land only when you say land).
/// </summary>
[Guid("C4A91E70-6B2D-4F58-9C11-8E0A7D2B44F1")]
public class HeyDoodCommand : Command
{
    public override string EnglishName => "HeyDood";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc);

    internal static Result Run(RhinoDoc doc)
    {
        if (!IsUnlocked())
        {
            OooLog.Line(
                "Doud voice is off. Install Doud with voice from Esi (/dood) to try it.");
            return Result.Success;
        }

        var go = new GetOption();
        go.SetCommandPrompt("Doud (points and talks, does not edit the model)");
        var on = go.AddOption("On");
        var off = go.AddOption("Off");
        var ask = go.AddOption("Ask");
        var mic = go.AddOption("MicTest");
        var result = go.Get();
        if (result == GetResult.Cancel) return Result.Cancel;
        if (result != GetResult.Option) return Result.Cancel;
        var index = go.Option().Index;
        if (index == off)
        {
            HeyDoodVoice.Stop();
            HeyDoodOverlay.Hide();
            HeyDoodTurn.Hide();
            OooLog.Line("Doud off.");
            return Result.Success;
        }
        if (index == mic)
        {
            RunMicTest(setMicOk: true);
            return Result.Success;
        }
        if (index == on)
        {
            if (!ReadMicOk())
            {
                OooLog.Line("Doud: quick mic check first. You will hear what Doud heard.");
                var test = RunMicTest(setMicOk: true);
                if (!test.Ok)
                {
                    OooLog.Line("Doud: fix the mic, then HeyDood MicTest or On again.");
                    return Result.Success;
                }
            }
            var voice = HeyDoodVoice.Start(Teach);
            OooLog.Line(voice ?? "Doud is listening. Say hey doud, doud, or dude, then what you need.");
            return Result.Success;
        }
        if (index == ask)
        {
            var text = new GetString();
            text.SetCommandPrompt("Doud, what do you need?");
            text.AcceptNothing(true);
            if (text.Get() != GetResult.String) return Result.Cancel;
            Teach(text.StringResult());
            return Result.Success;
        }
        return Result.Cancel;
    }

    /// <summary>
    /// Voice build: start listening on first Idle after load. Off the UI thread
    /// because the speech engine start blocks up to four seconds. No welcome.
    /// </summary>
    internal static void AutoStartIfVoiceBuild()
    {
        if (!IsUnlocked()) return;
        var boot = new Thread(() =>
        {
            if (!ReadMicOk())
            {
                OooLog.Line("Doud: quick mic check first. You will hear what Doud heard.");
                var test = HeyDoodMicTest.Run(OooLog.Line);
                if (test.Ok) WriteMicOk();
                else
                {
                    if (test.LogLine is not null) OooLog.Line(test.LogLine);
                    OooLog.Line("Doud: say HeyDood MicTest after the mic works. Listening stays off until then.");
                    return;
                }
            }
            var status = HeyDoodVoice.Start(Teach);
            if (status is not null)
                OooLog.Line(status.StartsWith("Doud", StringComparison.Ordinal) ? status : "Doud: " + status);
            else OooLog.Line("Doud is listening. Say hey doud, then what you need.");
        })
        {
            IsBackground = true,
            Name = "Doud boot voice",
        };
        boot.SetApartmentState(ApartmentState.STA);
        boot.Start();
    }

    static HeyDoodMicTestResult RunMicTest(bool setMicOk)
    {
        var test = HeyDoodMicTest.Run(OooLog.Line);
        if (test.LogLine is not null) OooLog.Line(test.LogLine);
        if (setMicOk && test.Ok) WriteMicOk();
        return test;
    }

    static bool ReadMicOk()
    {
        try
        {
            var json = ReadHeyDoodJson();
            if (string.IsNullOrWhiteSpace(json)) return false;
            return json.IndexOf("\"mic_ok\":true", StringComparison.Ordinal) >= 0
                || json.IndexOf("\"mic_ok\": true", StringComparison.Ordinal) >= 0;
        }
        catch
        {
            return false;
        }
    }

    static void WriteMicOk()
    {
        try
        {
            if (ReadMicOk()) return;
            var json = ReadHeyDoodJson();
            WriteHeyDoodJson(HeyDoodCoach.MergeMicOkJson(json));
        }
        catch
        {
            /* local profile only */
        }
    }

    internal static void Teach(string? utterance)
    {
        if (string.IsNullOrWhiteSpace(utterance) || HeyDoodSttMessages.IsMicFailureLine(utterance))
            return;
        var json = ReadHeyDoodJson();
        var profile = HeyDoodCoach.ReadCallNameProfile(json);
        if (HeyDoodIdea.Waiting)
        {
            var idea = HeyDoodCoach.IdeaReply(utterance);
            if (idea == "accept")
            {
                HeyDoodIdea.Clear();
                HeyDoodOverlay.DropSuggest();
                HeyDoodSketch.Clear();
                var handoff = HeyDoodCoach.HandoffLesson("rhino");
                handoff.Speak = HeyDoodCoach.Address(handoff.Speak, profile.CallName);
                OooLog.Line("Doud: " + handoff.Speak);
                HeyDoodOverlay.Show(handoff);
                HeyDoodVoice.Speak(handoff.Speak);
                return;
            }
            if (idea == "reject")
            {
                HeyDoodOverlay.DropSuggest();
                var again = HeyDoodCoach.Address("Sketch another try. I still have the history of this sheet.", profile.CallName);
                OooLog.Line("Doud: " + again);
                HeyDoodVoice.Speak(again);
                return;
            }
        }
        var intro = HeyDoodCoach.TryCallNameIntro(profile, utterance, "rhino");
        if (intro is not null)
        {
            if (intro.Patch is not null)
                WriteHeyDoodJson(HeyDoodCoach.MergeProfileJson(json, intro.Patch));
            OooLog.Line("Doud: " + intro.Lesson.Speak);
            HeyDoodVoice.Speak(intro.Lesson.Speak);
            TrackIfConsented("doud.intro", intro.Lesson.Action);
            if (!string.IsNullOrWhiteSpace(intro.FollowUp))
                Teach(intro.FollowUp);
            return;
        }

        var callName = profile.CallName;
        var howTo = ReadHowToNote();
        var howReply = HeyDoodCoach.HowToReply(utterance);
        if (howReply.Length > 0 && howTo.Id.Length > 0)
        {
            var replay = HeyDoodToolLessons.ById(howTo.Id);
            if (replay is not null)
            {
                replay.Heard = true;
                replay.Reason = "corpus";
                replay.ExecutesGeometry = false;
                ShowHowTo(HeyDoodCoach.PresentHowTo(replay, howTo, utterance), callName);
                return;
            }
        }

        var lesson = HeyDoodCoach.Coach("rhino", utterance);
        if (!lesson.Heard)
        {
            if (!HeyDoodVoice.IsRunning)
                OooLog.Line("Doud: say hey doud, doud, or dude, then what you need.");
            return;
        }

        TrackIfConsented(lesson.Action.Length > 0
            ? (lesson.Action == "status" ? "doud.status" : "doud.action")
            : "doud.lesson", lesson.Action);

        var memory = HeyDoodMemory.For(RhinoDoc.ActiveDoc);

        if (lesson.Action == "status")
        {
            // Answered from the OOO memory layer. No model, no Core round trip.
            var status = HeyDoodCoach.Address(HeyDoodCoach.StatusSpeak(memory), callName);
            var active = RhinoDoc.ActiveDoc;
            if (active is not null)
            {
                var session = DocumentSession.ForDocument(active.RuntimeSerialNumber);
                if (session.AccessPaused)
                {
                    var why = string.IsNullOrWhiteSpace(session.AccessPausedReason)
                        ? "Land and vault sync are paused."
                        : "Land and vault sync are paused: " + session.AccessPausedReason.Trim() + ".";
                    status += " " + why + " Seals and local history still work on this sheet.";
                }
            }
            OooLog.Line("Doud: " + status);
            HeyDoodVoice.Speak(status);
            return;
        }

        if (lesson.Action.Length > 0)
        {
            var spoken = HeyDoodCoach.Address(lesson.Speak, callName);
            OooLog.Line("Doud: " + spoken);
            HeyDoodVoice.Speak(spoken);
            HeyDoodDispatch.Queue(lesson.Action);
            return;
        }

        if (lesson.ExecutesGeometry)
        {
            OooLog.Line("Doud refused a geometry change.");
            return;
        }
        var lessonSpoken = HeyDoodCoach.Address(lesson.Speak, callName);
        var sketch = HeyDoodSketch.TakeNote();
        // A sketch over the model is about the geometry, even when a tool lesson also matched.
        if (HeyDoodCoach.WantsVision(lesson) || sketch.Length > 0)
        {
            var said = utterance ?? "";
            if (sketch.Length > 0) said = said + " " + sketch;
            memory ??= new HeyDoodCoach.WorkContext();
            memory.HowTo = HeyDoodCoach.HowToLine(howTo);
            memory.Doing = HeyDoodCoach.GuessDoing(
                memory.GeometryNote,
                memory.RecentMoments,
                memory.LastSeal,
                HeyDoodSketch.PeekClass());
            byte[]? jpeg = HeyDoodCapture.TakePending();
            if (jpeg is null)
            {
                try { jpeg = HeyDoodCapture.TryJpeg(RhinoDoc.ActiveDoc); }
                catch { jpeg = null; }
            }
            var local = lesson;
            local.Speak = lessonSpoken;
            _ = System.Threading.Tasks.Task.Run(async () =>
            {
                var vision = await HeyDoodVision.AskAsync("rhino", said, jpeg, memory).ConfigureAwait(false);
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (vision is null || vision.ExecutesGeometry || string.IsNullOrWhiteSpace(vision.Speak))
                    {
                        var fallback = HeyDoodCoach.Address(HeyDoodCoach.WithVisionFallback(local.Speak), callName);
                        OooLog.Line("Doud: " + fallback);
                        KeepOneStep(local);
                        if (local.Steps.Count > 0) OooLog.Line("  " + local.Steps[0]);
                        local.Speak = fallback;
                        HeyDoodOverlay.Show(local);
                        HeyDoodVoice.Speak(fallback);
                        return;
                    }
                    vision.Job = HeyDoodCoach.ResolveJob(vision.Job, HeyDoodSketch.PeekClass(), utterance);
                    vision.Speak = HeyDoodCoach.SpeakWithGuess(vision.Speak, memory.Doing, vision.Job);
                    vision.Speak = HeyDoodCoach.Address(vision.Speak, callName);
                    OooLog.Line("Doud: " + vision.Speak);
                    HeyDoodOverlay.Show(vision);
                    HeyDoodVoice.Speak(vision.Speak);
                }));
            });
            return;
        }

        if (lesson.Reason == "corpus" || lesson.Reason == "do")
        {
            ShowHowTo(HeyDoodCoach.PresentHowTo(lesson, howTo, utterance), callName);
            return;
        }

        OooLog.Line("Doud: " + lessonSpoken);
        KeepOneStep(lesson);
        if (lesson.Steps.Count > 0) OooLog.Line("  " + lesson.Steps[0]);
        lesson.Speak = lessonSpoken;
        HeyDoodOverlay.Show(lesson);
        HeyDoodVoice.Speak(lessonSpoken);
    }

    static void ShowHowTo(HeyDoodCoach.HowToTurn turn, string? callName)
    {
        var spoken = HeyDoodCoach.Address(turn.Lesson.Speak, callName);
        OooLog.Line("Doud: " + spoken);
        if (turn.Lesson.Steps.Count > 0) OooLog.Line("  " + turn.Lesson.Steps[0]);
        if (!string.IsNullOrWhiteSpace(turn.Lesson.Next)) OooLog.Line("  Next: " + turn.Lesson.Next);
        turn.Lesson.Speak = spoken;
        turn.Lesson.ExecutesGeometry = false;
        HeyDoodOverlay.Show(turn.Lesson);
        HeyDoodVoice.Speak(spoken);
        WriteHowToNote(turn.Note);
    }

    /// <summary>Card and log show the current step, plus one next line. Not a pile of pointers.</summary>
    static void KeepOneStep(HeyDoodCoach.Lesson lesson)
    {
        lesson.ExecutesGeometry = false;
        var steps = new List<string>();
        foreach (var step in lesson.Steps)
        {
            if (!string.IsNullOrWhiteSpace(step)) steps.Add(step.Trim());
        }
        if (steps.Count <= 1)
        {
            if (steps.Count == 1) lesson.Steps = steps;
            return;
        }
        if (string.IsNullOrWhiteSpace(lesson.Next)) lesson.Next = steps[1];
        lesson.Steps = new[] { steps[0] };
    }

    static HeyDoodCoach.HowToNote ReadHowToNote()
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var path = Path.Combine(home, ".esi", "hey-dood-howto.json");
            return HeyDoodCoach.ReadHowTo(DurableConfigFile.ReadValidText(path));
        }
        catch
        {
            return new HeyDoodCoach.HowToNote();
        }
    }

    static void WriteHowToNote(HeyDoodCoach.HowToNote note)
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var esiDir = Path.Combine(home, ".esi");
            Directory.CreateDirectory(esiDir);
            var path = Path.Combine(esiDir, "hey-dood-howto.json");
            File.WriteAllText(path, HeyDoodCoach.WriteHowTo(note), new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        }
        catch
        {
            // The lesson still speaks if the journal cannot be saved.
        }
    }

    static bool UxConsented()
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var path = Path.Combine(home, ".esi", "ux-consent.json");
            return HeyDoodCoach.ReadUxConsent(DurableConfigFile.ReadValidText(path));
        }
        catch
        {
            return false;
        }
    }

    static void TrackIfConsented(string eventName, string action)
    {
        if (!UxConsented()) return;
        var props = new System.Collections.Generic.Dictionary<string, object>
        {
            ["host"] = "rhino",
        };
        if (!string.IsNullOrWhiteSpace(action)) props["action"] = action;
        _ = EsiPlatformClient.EmitAsync(eventName, props);
    }

    static string ReadHeyDoodJson()
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var path = Path.Combine(home, ".esi", "hey-dood.json");
            return DurableConfigFile.ReadValidText(path) ?? "";
        }
        catch
        {
            return "";
        }
    }

    static void WriteHeyDoodJson(string json)
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var esiDir = Path.Combine(home, ".esi");
            Directory.CreateDirectory(esiDir);
            var path = Path.Combine(esiDir, "hey-dood.json");
            File.WriteAllText(path, json, new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        }
        catch
        {
            // ignore
        }
    }

    internal static bool IsUnlocked()
    {
        try
        {
            return HeyDoodCoach.ReadUnlock(ReadHeyDoodJson());
        }
        catch
        {
            return false;
        }
    }
}
