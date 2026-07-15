using System;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Feature gates for the active host model (Echo / ORWD / Mist / combo / All).
/// Env vars remain escape hatches for local testing.
/// </summary>
public static class OooRhinoFeature
{
    /// <summary>
    /// Land spatial + appearance + merge. Requires echo_capture (or legacy OOO_MVP1B / config).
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
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.EchoCapture;
            return EsiPlatformClient.IsConfigured;
        }
    }

    /// <summary>Reconnect from .ooo/config.json when a saved document opens.</summary>
    public static bool AutoConnectOnOpen =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT"),
            "1",
            StringComparison.Ordinal);

    /// <summary>
    /// ORWD forward travel (explore + suggest). Prefers orwd_* from active host model;
    /// falls back to Esi configured (beta default) or ORWD setup file.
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
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.OrwdExplore
                    || HostModelSelection.Capabilities.OrwdSuggest;
            return EsiPlatformClient.IsConfigured || EsiPlatformClient.IsOrwdConfigured;
        }
    }

    /// <summary>Mist collab surface (future UI). Requires mist_collab on active model.</summary>
    public static bool MistEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_MIST");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.MistCollab;
            return EsiPlatformClient.IsMistConfigured;
        }
    }

    /// <summary>Trace pad (push / flip / dim / carry). Requires trace_overlay on active model.</summary>
    public static bool TraceEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_TRACE");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.TraceOverlay;
            return EsiPlatformClient.IsTraceConfigured;
        }
    }

    public static string ActiveHostModelId => HostModelSelection.ActiveModelId;
}
