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
    /// Land spatial + appearance + Echo branch/merge (Knife, Zip, Merge ↑, explore).
    /// When host models are loaded, Echo Capture on the active model wins over env.
    /// </summary>
    public static bool LandEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_MVP1B");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.EchoCapture;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsConfigured;
        }
    }

    /// <summary>
    /// Echo Memory branch marriage: Knife / Zip / Merge ↑ / rename on Echo sheets.
    /// Locked off for now — Seals + Moments push via OOO first; set OOO_ECHO_BRANCH=1 to re-enable.
    /// </summary>
    public static bool EchoBranchEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_ECHO_BRANCH");
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return LandEnabled;
            return false;
        }
    }

    /// <summary>
    /// New explore / Return to main sandbox. Locked off with Knife until Seals/Moments are solid.
    /// Escape: OOO_ECHO_BRANCH=1 (and Forward for ORWD-only explore).
    /// </summary>
    public static bool ExploreEnabled => EchoBranchEnabled;

    /// <summary>Reconnect from .ooo/config.json when a saved document opens.</summary>
    public static bool AutoConnectOnOpen =>
        !string.Equals(
            Environment.GetEnvironmentVariable("OOO_NO_AUTO_CONNECT"),
            "1",
            StringComparison.Ordinal);

    /// <summary>
    /// ORWD forward travel (visual next suggest + explore apply). When host models are
    /// loaded, only the active model wins (Solo Echo must not keep ORWD chrome because
    /// ORWD Setup set OOO_FORWARD=1). Env / setup files are offline fallbacks only.
    /// </summary>
    public static bool ForwardEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_FORWARD");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            // Selected host model is authoritative once the session list is loaded.
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.OrwdExplore
                    || HostModelSelection.Capabilities.OrwdSuggest;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsConfigured || EsiPlatformClient.IsOrwdConfigured;
        }
    }

    /// <summary>
    /// Mist collab surface. When host models are loaded, only the active model wins
    /// (Solo Echo must not keep Mist chrome because Mist Setup set OOO_MIST=1).
    /// </summary>
    public static bool MistEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_MIST");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.MistCollab;
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsMistConfigured;
        }
    }

    /// <summary>
    /// Trace pad (push / flip / dim / carry). Only when the <b>active host model</b>
    /// includes Trace (Solo Trace or an explicit Trace combo). Local setup
    /// (OOO_TRACE / trace-setup.json) unlocks entitlement; it does not turn Trace
    /// on while Echo / Mist / ORWD is selected.
    /// </summary>
    public static bool TraceEnabled
    {
        get
        {
            var v = Environment.GetEnvironmentVariable("OOO_TRACE");
            if (string.Equals(v, "0", StringComparison.Ordinal)
                || string.Equals(v, "false", StringComparison.OrdinalIgnoreCase))
                return false;
            // Host models loaded: only the selected model (or Trace combo) enables the pad.
            if (HostModelSelection.Models.Count > 0)
                return HostModelSelection.Capabilities.TraceOverlay;
            // Pre-Connect / offline: local Trace setup may enable for smoke tests.
            if (string.Equals(v, "1", StringComparison.Ordinal)
                || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase))
                return true;
            return EsiPlatformClient.IsTraceConfigured;
        }
    }

    public static string ActiveHostModelId => HostModelSelection.ActiveModelId;
}
