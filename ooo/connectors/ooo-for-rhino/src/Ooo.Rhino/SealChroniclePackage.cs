using System;
using System.Threading;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// After Seal: wait for tip CAD + viewport still, then print one user-facing line.
/// Intermediate tip/viewport lines stay quiet while a package is armed.
/// </summary>
internal static class SealChroniclePackage
{
    private static readonly object Gate = new();
    private static Package? _active;

    private sealed class Package
    {
        public string Label = "";
        public string RecordId = "";
        public int TipDone; // 0 pending, 1 ok, -1 fail
        public int StillDone;
        public string? TipError;
        public string? StillError;
        public int Reported;
    }

    public static bool IsArmed
    {
        get
        {
            lock (Gate) return _active is not null && Interlocked.CompareExchange(ref _active.Reported, 0, 0) == 0;
        }
    }

    public static void Arm(string recordId, string? label)
    {
        lock (Gate)
        {
            _active = new Package
            {
                RecordId = (recordId ?? "").Trim(),
                Label = string.IsNullOrWhiteSpace(label) ? "Seal" : label.Trim(),
                TipDone = 0,
                StillDone = 0,
                TipError = null,
                StillError = null,
                Reported = 0,
            };
        }
    }

    public static void ReportTipOk(string? recordId = null) => ReportTip(true, null, recordId);

    public static void ReportTipFailed(string? error, string? recordId = null) =>
        ReportTip(false, error, recordId);

    public static void ReportStillOk(string? recordId = null) => ReportStill(true, null, recordId);

    public static void ReportStillFailed(string? error, string? recordId = null) =>
        ReportStill(false, error, recordId);

    private static void ReportTip(bool ok, string? error, string? recordId)
    {
        Package? pkg;
        lock (Gate)
        {
            pkg = _active;
            if (pkg is null) return;
            if (!Matches(pkg, recordId)) return;
            if (pkg.TipDone != 0) return;
            pkg.TipDone = ok ? 1 : -1;
            pkg.TipError = error;
        }
        MaybeFinish(pkg);
    }

    private static void ReportStill(bool ok, string? error, string? recordId)
    {
        Package? pkg;
        lock (Gate)
        {
            pkg = _active;
            if (pkg is null) return;
            if (!Matches(pkg, recordId)) return;
            if (pkg.StillDone != 0) return;
            pkg.StillDone = ok ? 1 : -1;
            pkg.StillError = error;
        }
        MaybeFinish(pkg);
    }

    private static bool Matches(Package pkg, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return true;
        if (string.IsNullOrWhiteSpace(pkg.RecordId)) return true;
        return string.Equals(pkg.RecordId, recordId.Trim(), StringComparison.Ordinal);
    }

    private static void MaybeFinish(Package pkg)
    {
        if (pkg.TipDone == 0 || pkg.StillDone == 0) return;
        if (Interlocked.Exchange(ref pkg.Reported, 1) != 0) return;

        lock (Gate)
        {
            if (ReferenceEquals(_active, pkg))
                _active = null;
        }

        var name = pkg.Label;
        if (pkg.TipDone > 0 && pkg.StillDone > 0)
        {
            WriteLine($"OOO: Chronicle ready \"{name}\" (file + still)");
            return;
        }

        if (pkg.TipDone <= 0 && pkg.StillDone <= 0)
        {
            if (IsWaiting(pkg.TipError) && IsWaiting(pkg.StillError))
            {
                WriteLine($"OOO: Chronicle waiting \"{name}\" (file + still saved for retry)"
                    + FormatErr(pkg.TipError, pkg.StillError));
                return;
            }
            WriteLine(
                $"OOO: Chronicle package failed \"{name}\" (file + still)"
                + FormatErr(pkg.TipError, pkg.StillError));
            return;
        }

        if (pkg.TipDone <= 0)
        {
            var tipErr = pkg.TipError ?? "";
            if (tipErr.IndexOf("queued", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                WriteLine(
                    $"OOO: Chronicle file waiting \"{name}\" (will retry)"
                    + (pkg.StillDone > 0 ? "; still ready" : ""));
                return;
            }

            WriteLine(
                $"OOO: Chronicle package failed \"{name}\" (file)"
                + (string.IsNullOrWhiteSpace(pkg.TipError) ? "" : $": {pkg.TipError}"));
            return;
        }

        if (IsWaiting(pkg.StillError))
        {
            WriteLine($"OOO: Chronicle still waiting \"{name}\" (saved for retry); file ready: {pkg.StillError}");
            return;
        }

        WriteLine(
            $"OOO: Chronicle package failed \"{name}\" (still)"
            + (string.IsNullOrWhiteSpace(pkg.StillError) ? "" : $": {pkg.StillError}"));
    }

    private static string FormatErr(string? tip, string? still)
    {
        var t = string.IsNullOrWhiteSpace(tip) ? "" : $" file: {tip}";
        var s = string.IsNullOrWhiteSpace(still) ? "" : $" still: {still}";
        return t + s;
    }

    private static bool IsWaiting(string? error) =>
        error?.IndexOf("retry", StringComparison.OrdinalIgnoreCase) >= 0
        || error?.IndexOf("queued", StringComparison.OrdinalIgnoreCase) >= 0;

    private static void WriteLine(string message)
    {
        RhinoApp.InvokeOnUiThread(new Action(() => RhinoApp.WriteLine(message)));
    }
}
