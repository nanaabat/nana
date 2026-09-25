using System;
using System.IO;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Doud: the voice and visual side of Dood inside Rhino.
/// Protected on Dood 1.8.52. Wakes only when ~/.esi/hey-dood.json says unlock true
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
                "Doud is not in this Dood build (Dood "
                + HeyDoodCoach.ProtectedDoodVersion
                + " stays quiet). Install the Doud download from Esi to try it.");
            return Result.Success;
        }

        var go = new GetOption();
        go.SetCommandPrompt("Doud (points and talks, does not edit the model)");
        var on = go.AddOption("On");
        var off = go.AddOption("Off");
        var ask = go.AddOption("Ask");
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
        if (index == on)
        {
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
        _ = System.Threading.Tasks.Task.Run(() =>
        {
            var error = HeyDoodVoice.Start(Teach);
            if (error is not null) OooLog.Debug("Doud: " + error);
            else OooLog.Debug("Doud: listening (voice build).");
        });
    }

    internal static void Teach(string? utterance)
    {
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
            var status = HeyDoodCoach.StatusSpeak(memory);
            OooLog.Line("Doud: " + status);
            HeyDoodVoice.Speak(status);
            return;
        }

        if (lesson.Action.Length > 0)
        {
            OooLog.Line("Doud: " + lesson.Speak);
            HeyDoodVoice.Speak(lesson.Speak);
            HeyDoodDispatch.Queue(lesson.Action);
            return;
        }

        if (lesson.ExecutesGeometry)
        {
            OooLog.Line("Doud refused a geometry change.");
            return;
        }
        OooLog.Line("Doud: " + lesson.Speak);
        foreach (var step in lesson.Steps)
            OooLog.Line("  " + step);
        HeyDoodOverlay.Show(lesson);
        HeyDoodVoice.Speak(lesson.Speak);
        var said = utterance ?? "";
        byte[]? jpeg = null;
        try { jpeg = HeyDoodCapture.TryJpeg(RhinoDoc.ActiveDoc); }
        catch { jpeg = null; }
        _ = System.Threading.Tasks.Task.Run(async () =>
        {
            var vision = await HeyDoodVision.AskAsync("rhino", said, jpeg, memory).ConfigureAwait(false);
            if (vision is null || vision.ExecutesGeometry) return;
            RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                OooLog.Line("Doud: " + vision.Speak);
                HeyDoodOverlay.Show(vision);
                HeyDoodVoice.Speak(vision.Speak);
            }));
        });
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

    internal static bool IsUnlocked()
    {
        try
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var path = Path.Combine(home, ".esi", "hey-dood.json");
            return HeyDoodCoach.ReadUnlock(DurableConfigFile.ReadValidText(path));
        }
        catch
        {
            return false;
        }
    }
}
