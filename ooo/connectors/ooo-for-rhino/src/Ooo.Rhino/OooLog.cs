using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Command-line logging. Dood-facing lines only on the Rhino prompt.
/// Backend <c>OOO:</c> chatter must call <see cref="Debug"/> (silent unless <c>OOO_DEBUG=1</c>).
/// </summary>
public static class OooLog
{
    public static bool DebugEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_DEBUG");
            return string.Equals(v, "1", StringComparison.Ordinal)
                   || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase);
        }
    }

    /// <summary>Rare, actionable Dood-facing line (no <c>OOO:</c> prefix).</summary>
    public static void Info(string message) => RhinoApp.WriteLine(message);

    /// <summary>Backend diagnostics; silent unless OOO_DEBUG=1.</summary>
    public static void Debug(string message)
    {
        if (DebugEnabled) RhinoApp.WriteLine(message);
    }

    /// <summary>
    /// Route a message: backend <c>OOO…</c> chatter → Debug; everything else → Info.
    /// Use at former <c>RhinoApp.WriteLine($"OOO:…")</c> call sites during Connect / Seal / capture.
    /// </summary>
    public static void Line(string message)
    {
        if (IsBackendNoise(message)) Debug(message);
        else Info(message);
    }

    /// <summary>True for engine chatter that must not appear on the command line.</summary>
    public static bool IsBackendNoise(string? message)
    {
        if (string.IsNullOrWhiteSpace(message)) return false;
        var m = message.TrimStart();
        return m.StartsWith("OOO:", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO ", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO client", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO capture", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO connect", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO create", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO <->", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO Mist", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO marriage", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO learning", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO self-test", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO vault", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO recoverable", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO beta:", StringComparison.OrdinalIgnoreCase)
               || m.StartsWith("OOO connected", StringComparison.OrdinalIgnoreCase);
    }
}
