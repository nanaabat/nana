using System;

namespace Ooo.Rhino;

/// <summary>Feature flags for MVP sub-stages (1A capture, 1B+ land including 1C appearance).</summary>
public static class OooRhinoFeature
{
    /// <summary>Land spatial + appearance (1B/1C). Set OOO_MVP1B=1 to enable.</summary>
    public static bool LandEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_MVP1B");
            return string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase);
        }
    }

    /// <summary>Reconnect from .ooo/config.json when a saved document opens.</summary>
    public static bool AutoConnectOnOpen =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT"),
            "1",
            StringComparison.Ordinal);
}
