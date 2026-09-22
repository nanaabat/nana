using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Live Rhino modeling tests: build geometry, read moments + seals.
/// Run with Core up: OooManualSessionTest
/// </summary>
[Guid("8F3C1A9E-6B2D-4E70-A4C8-1D5E9B7F2036")]
[CommandStyle(Style.Hidden)]
public class OooManualSessionTestCommand : Command
{
    public override string EnglishName => "OooManualSessionTest";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!TryPrepareCoreClient(out var client, out var prepareError))
        {
            RhinoApp.WriteLine($"OOO: {prepareError}");
            return Result.Failure;
        }

        try
        {
            if (!client.HealthAsync().GetAwaiter().GetResult())
            {
                RhinoApp.WriteLine("OOO: Core health failed. Start Core, then retry.");
                return Result.Failure;
            }
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: Core unreachable ({ex.Message}).");
            return Result.Failure;
        }

        string? filter = null;
        var watch = mode != RunMode.Scripted;
        if (mode == RunMode.Scripted)
        {
            filter = Environment.GetEnvironmentVariable("OOO_SESSION_TEST_FILTER");
            watch = string.Equals(
                Environment.GetEnvironmentVariable("OOO_SESSION_TEST_WATCH"),
                "1",
                StringComparison.Ordinal);
        }
        else
        {
            var gs = new GetString();
            gs.SetCommandPrompt("Filter (Enter=all, list=ids, geometry=exactness). Then you can watch History.");
            gs.AcceptNothing(true);
            var get = gs.Get();
            if (get == GetResult.Cancel) return Result.Cancel;
            if (get != GetResult.Nothing)
                filter = gs.StringResult()?.Trim();
        }

        if (string.Equals(filter, "list", StringComparison.OrdinalIgnoreCase))
        {
            RhinoApp.WriteLine("Manual session cases:");
            foreach (var c in ManualSessionCases.All)
                RhinoApp.WriteLine($"  {c.Id} - {c.Title}");
            return Result.Success;
        }

        var cases = ManualSessionCases.All;
        if (!string.IsNullOrWhiteSpace(filter))
        {
            cases = cases
                .Where(c =>
                    c.Id.IndexOf(filter!, StringComparison.OrdinalIgnoreCase) >= 0
                    || c.Title.IndexOf(filter!, StringComparison.OrdinalIgnoreCase) >= 0)
                .ToList();
            if (cases.Count == 0)
            {
                RhinoApp.WriteLine($"No cases match '{filter}'. Type list for ids.");
                return Result.Nothing;
            }
        }

        RhinoApp.WriteLine(
            $"Manual session test: {cases.Count} case(s). "
            + $"Land={(OooRhinoFeature.LandEnabled ? "on" : "off")}. "
            + (watch ? "Watch: pause after each case so you can scrub History." : "Watch off."));

        var results = new List<ManualCaseResult>();
        string? sandboxId = null;
        try
        {
            using var harness = ManualSessionTestHarness.Start(doc, client);
            sandboxId = harness.SandboxId;
            harness.OpenHistoryForWatch();
            foreach (var c in cases)
            {
                RhinoApp.WriteLine($"-- case {c.Id}: {c.Title}");
                try
                {
                    foreach (var r in c.Run(harness))
                    {
                        results.Add(r);
                        if (!r.Pass)
                            ManualSessionFailureLog.Record(r, c.Id, sandboxId);
                    }
                }
                catch (Exception ex)
                {
                    var err = ManualCaseResult.General($"{c.Id}: exception", false, ex.Message);
                    results.Add(err);
                    ManualSessionFailureLog.Record(err, c.Id, sandboxId);
                    RhinoApp.WriteLine($"  ERROR {c.Id}: {ex.Message}");
                }

                harness.RefreshHistoryForWatch();
                harness.PrintSealsAndMoments(c.Id);
                if (watch && !PauseAfterCase(c.Id))
                    break;
            }

            harness.HoldForInspection();
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"Manual session test ABORTED: {DescribeAbort(ex)}");
            return Result.Failure;
        }

        var pass = results.Count(r => r.Pass);
        var fail = results.Count(r => !r.Pass);
        var geometryFail = results.Count(r => !r.Pass && r.GeometryExact);
        ManualSessionFailureLog.EndRun(pass, fail, geometryFail);

        foreach (var r in results)
        {
            var tag = r.GeometryExact ? "[GEO] " : "";
            RhinoApp.WriteLine($"  {(r.Pass ? "PASS" : "FAIL")} {tag}{r.Name} - {r.Detail}");
            if (!r.Pass && r.GeometryExact)
            {
                RhinoApp.WriteLine(
                    $"         expected: {r.Expected ?? "?"}");
                RhinoApp.WriteLine(
                    $"         actual:   {r.Actual ?? "?"}");
                if (r.CenterDrift is not null)
                    RhinoApp.WriteLine(
                        $"         drift: center={r.CenterDrift:0.#####} diag={r.DiagonalDrift:0.#####} vol={r.VolumeDrift:0.#####}");
            }
        }

        RhinoApp.WriteLine($"Manual session test done: {pass} pass, {fail} fail ({geometryFail} geometry).");
        try
        {
            var dir = System.IO.Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Ooo");
            System.IO.Directory.CreateDirectory(dir);
            var path = System.IO.Path.Combine(dir, "session-test-last.json");
            var json =
                "{"
                + $"\"utc\":\"{DateTime.UtcNow:o}\","
                + $"\"all_pass\":{(fail == 0 ? "true" : "false")},"
                + $"\"pass\":{pass},"
                + $"\"fail\":{fail},"
                + $"\"geometry_fail\":{geometryFail},"
                + $"\"sandbox_id\":{System.Text.Json.JsonSerializer.Serialize(sandboxId ?? "")}"
                + "}";
            System.IO.File.WriteAllText(path, json);
            RhinoApp.WriteLine($"Manual session test report: {path}");
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"Manual session test: could not write report ({ex.Message})");
        }
        if (geometryFail > 0)
        {
            RhinoApp.WriteLine(
                $"Geometry failures logged to: {ManualSessionFailureLog.LogPath}");
            RhinoApp.WriteLine("Re-run with filter 'geometry' to focus on exactness cases.");
        }

        RhinoApp.WriteLine("");
        RhinoApp.WriteLine("Drawing is still here. Open OOO History:");
        RhinoApp.WriteLine("  Seals tab  = named tips (click / ↑↓ to preview, Enter to Land)");
        RhinoApp.WriteLine("  Moments tab = every create/move/reshape");
        RhinoApp.WriteLine("When finished looking: OooManualSessionCleanup");
        return fail == 0 ? Result.Success : Result.Failure;
    }

    /// <summary>
    /// Hosted Core rejects CreateProject without a bearer. Same gate as OooConnect
    /// (explicit SessionTest command — not EndCommand, so Core RTT is allowed).
    /// </summary>
    private static bool TryPrepareCoreClient(out OooHttpClient client, out string error)
    {
        var plugin = OooRhinoPlugin.Instance;
        error = "";
        var existing = plugin.Client;
        if (existing is null)
        {
            client = null!;
            error = "client not initialized.";
            return false;
        }

        client = existing;

        var oooApi = Environment.GetEnvironmentVariable("OOO_API");
        var localDevBypass = CoreEndpointPolicy.AllowsLocalDevBypass(
            oooApi,
            EsiPlatformClient.IsConfigured);
        var useHostedEsi = EsiPlatformClient.IsConfigured && !localDevBypass;

        if (useHostedEsi)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                error = string.IsNullOrWhiteSpace(gate.Message)
                    ? "Esi sign-in required. Open Esi -> /dood, run Dood, then retry SessionTest."
                    : gate.Message;
                return false;
            }

            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint.TrimEnd('/'),
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint!);
                client = plugin.Client!;
                RhinoApp.WriteLine($"OOO: using Esi Core endpoint → {gate.OooEndpoint}");
            }

            plugin.Client!.SetBearerToken(gate.CoreToken);
            return true;
        }

        if (localDevBypass)
            return true;

        error =
            "Sign in at Esi -> /dood, or set OOO_API=http://127.0.0.1:8080 for local Core.";
        return false;
    }

    private static string DescribeAbort(Exception ex)
    {
        var http = ex as HttpRequestException ?? ex.InnerException as HttpRequestException;
        var text = http?.Message ?? ex.Message;
        if (text.IndexOf("401", StringComparison.Ordinal) >= 0
            || text.IndexOf("Unauthorized", StringComparison.OrdinalIgnoreCase) >= 0)
        {
            return "Core 401 (Unauthorized). Echo session expired or has no Core token. "
                + "Open Esi -> /dood, run Dood, then retry SessionTest "
                + "(or Connect (dc) on this file first).";
        }

        return text;
    }

    private static bool PauseAfterCase(string caseId)
    {
        var gs = new GetString();
        gs.SetCommandPrompt(
            $"Case {caseId} done — scrub Seals/Moments in History, then Enter=next (cancel=stop)");
        gs.AcceptNothing(true);
        var get = gs.Get();
        return get != GetResult.Cancel;
    }
}
