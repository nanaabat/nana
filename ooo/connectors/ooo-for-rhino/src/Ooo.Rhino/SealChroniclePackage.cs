using System;
using System.Threading;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// After Seal: wait for tip CAD + viewport still. Package status is backend-only
/// (<see cref="OooLog.Debug"/>); the command line already got <c>Sealed "…".</c>
/// </summary>
internal static class SealChroniclePackage
{
    private static readonly object Gate = new();
    private static Package? _active;

    private sealed class Package
    {
        public string Label = "";
        public string RecordId = "";
        public string VaultId = "";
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

    public static void Arm(string recordId, string? label, string? vaultId = null)
    {
        lock (Gate)
        {
            _active = new Package
            {
                RecordId = (recordId ?? "").Trim(),
                VaultId = (vaultId ?? "").Trim(),
                Label = string.IsNullOrWhiteSpace(label) ? "Seal" : label.Trim(),
                TipDone = 0,
                StillDone = 0,
                TipError = null,
                StillError = null,
                Reported = 0,
            };
        }
    }

    /// <summary>
    /// Journal flush remapped a local tip id to a Core server id. Keep the armed
    /// Chronicle package matched so tip/still reports still complete the UX line.
    /// </summary>
    public static void RemapArmedRecord(string localId, string serverId)
    {
        if (string.IsNullOrWhiteSpace(localId) || string.IsNullOrWhiteSpace(serverId)) return;
        if (string.Equals(localId, serverId, StringComparison.Ordinal)) return;
        lock (Gate)
        {
            if (_active is null) return;
            if (!string.Equals(_active.RecordId, localId.Trim(), StringComparison.Ordinal)) return;
            _active.RecordId = serverId.Trim();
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
        var rid = recordId.Trim();
        if (string.Equals(pkg.RecordId, rid, StringComparison.Ordinal)) return true;
        // Tip/still may finish after Core remapped the tip id (or Arm still holds local).
        if (string.IsNullOrWhiteSpace(pkg.VaultId)) return false;
        try
        {
            var armed = Ooo.Client.IdRemapStore.ResolveRecord(pkg.VaultId, pkg.RecordId);
            var reported = Ooo.Client.IdRemapStore.ResolveRecord(pkg.VaultId, rid);
            return string.Equals(armed, reported, StringComparison.Ordinal);
        }
        catch
        {
            return false;
        }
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

    private static void WriteLine(string message)
    {
        // LAW: Chronicle tip/still package is backend. Never spam the Rhino command line.
        RhinoApp.InvokeOnUiThread(new Action(() => OooLog.Debug(message)));
    }
}
