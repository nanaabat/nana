using System;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Feature flags for MVP sub-stages (1A capture, 1B+ land including 1C appearance).</summary>
public static class OooRhinoFeature
{
    /// <summary>
    /// Land spatial + appearance (1B/1C) + merge. On by default for paid Esi beta;
    /// set OOO_MVP1B=0 to disable.
    /// </summary>
    public static bool LandEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_MVP1B");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsConfigured;
        }
    }

    /// <summary>
    /// ORWD explore / forward UI (New explore, Return to main, suggest rail).
    /// On by default when Esi is configured; set OOO_FORWARD=0 to disable, OOO_FORWARD=1 to force on.
    /// </summary>
    public static bool ForwardEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_FORWARD");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsConfigured;
        }
    }

    /// <summary>Reconnect from .ooo/config.json when a saved document opens.</summary>
    public static bool AutoConnectOnOpen =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT"),
            "1",
            StringComparison.Ordinal);
}
