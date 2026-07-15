using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Command-line logging. Normal users see rare actionable lines only.
/// Set <c>OOO_DEBUG=1</c> for per-node Land appearance, Mist chatter, etc.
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

    /// <summary>Rare, actionable (connect, hard fail, one-line land summary).</summary>
    public static void Info(string message) => RhinoApp.WriteLine(message);

    /// <summary>Verbose diagnostics; silent unless OOO_DEBUG=1.</summary>
    public static void Debug(string message)
    {
        if (DebugEnabled) RhinoApp.WriteLine(message);
    }
}
