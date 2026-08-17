using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Append-only failure log for studying recurring geometry drift between seals/moments.
/// File: %LOCALAPPDATA%\Ooo\session-test-failures.jsonl
/// </summary>
internal static class ManualSessionFailureLog
{
    private static readonly object Gate = new();
    private static string? _runId;
    private static string? _logPath;

    internal static string LogPath =>
        _logPath ??= Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Ooo",
            "session-test-failures.jsonl");

    internal static void BeginRun(string sandboxId)
    {
        _runId = $"{DateTime.UtcNow:yyyyMMdd-HHmmss}-{sandboxId.Substring(Math.Max(0, sandboxId.Length - 8))}";
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(LogPath)!);
        }
        catch
        {
            // ignore
        }

        Append(new Entry
        {
            Kind = "run_start",
            RunId = _runId,
            SandboxId = sandboxId,
            Utc = DateTime.UtcNow.ToString("o"),
        });
    }

    internal static void Record(ManualCaseResult result, string caseId, string sandboxId)
    {
        if (result.Pass) return;
        Append(new Entry
        {
            Kind = result.GeometryExact ? "geometry_drift" : "assert_fail",
            RunId = _runId ?? "",
            CaseId = caseId,
            SandboxId = sandboxId,
            Assertion = result.Name,
            RecordId = result.RecordId,
            SealName = result.SealName,
            Expected = result.Expected,
            Actual = result.Actual,
            Detail = result.Detail,
            CenterDrift = result.CenterDrift,
            DiagonalDrift = result.DiagonalDrift,
            VolumeDrift = result.VolumeDrift,
            Utc = DateTime.UtcNow.ToString("o"),
        });
    }

    internal static void EndRun(int pass, int fail, int geometryFail)
    {
        Append(new Entry
        {
            Kind = "run_end",
            RunId = _runId ?? "",
            Detail = $"pass={pass} fail={fail} geometry_fail={geometryFail}",
            Utc = DateTime.UtcNow.ToString("o"),
        });
    }

    internal static IReadOnlyList<string> RecentFailureSummary(int maxLines = 20)
    {
        var lines = new List<string>();
        if (!File.Exists(LogPath)) return lines;

        try
        {
            foreach (var line in File.ReadAllLines(LogPath))
            {
                if (line.IndexOf("\"geometry_drift\"", StringComparison.Ordinal) < 0
                    && line.IndexOf("\"assert_fail\"", StringComparison.Ordinal) < 0)
                    continue;
                lines.Add(line);
            }
        }
        catch
        {
            return lines;
        }

        if (lines.Count <= maxLines) return lines;
        return lines.GetRange(lines.Count - maxLines, maxLines);
    }

    private static void Append(Entry entry)
    {
        lock (Gate)
        {
            try
            {
                var json = JsonSerializer.Serialize(entry);
                File.AppendAllText(LogPath, json + Environment.NewLine);
            }
            catch (Exception ex)
            {
                RhinoApp.WriteLine($"Manual session test: could not write failure log ({ex.Message})");
            }
        }
    }

    private sealed class Entry
    {
        public string Kind { get; set; } = "";
        public string RunId { get; set; } = "";
        public string CaseId { get; set; } = "";
        public string SandboxId { get; set; } = "";
        public string Assertion { get; set; } = "";
        public string? RecordId { get; set; }
        public string? SealName { get; set; }
        public string? Expected { get; set; }
        public string? Actual { get; set; }
        public string Detail { get; set; } = "";
        public double? CenterDrift { get; set; }
        public double? DiagonalDrift { get; set; }
        public double? VolumeDrift { get; set; }
        public string Utc { get; set; } = "";
    }
}
