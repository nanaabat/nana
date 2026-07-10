namespace Ooo.Revit;

/// <summary>Keep plugin + EchoSetup versions in sync with new/esi/lib/revit/revit-versions.ts</summary>
internal static class OooRevitPluginInfo
{
    /// <summary>Bump when Revit add-in behavior changes (Connect, History, capture, land).</summary>
    public const string PluginVersion = "0.2.2";

    /// <summary>Matches REVIT_ECHO_SETUP_VERSION on esi-test.</summary>
    public const string EchoSetupVersion = "1.1.2";

    public static string WindowTitle => $"OOO History - Revit v{PluginVersion}";

    public static string StatusPrefix =>
        $"v{PluginVersion} (EchoSetup {EchoSetupVersion})";
}
