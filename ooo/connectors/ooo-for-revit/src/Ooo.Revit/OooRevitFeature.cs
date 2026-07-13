using System;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Feature flags for MVP sub-stages (1A capture, 1B+ land).</summary>
public static class OooRevitFeature
{
    public const string ToolRef = "revit";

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

    public static bool AutoConnectOnOpen =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT"),
            "1",
            StringComparison.Ordinal);

    /// <summary>Connect when the user first edits geometry (even before saving the .rvt).</summary>
    public static bool AutoConnectOnEdit =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT_ON_EDIT"),
            "1",
            StringComparison.Ordinal);
}
