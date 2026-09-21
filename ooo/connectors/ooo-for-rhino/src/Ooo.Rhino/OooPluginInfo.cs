namespace Ooo.Rhino;

/** Keep in sync with new/esi/lib/rhino/echo-setup-version.ts */
internal static class OooPluginInfo
{
    /// <summary>readonly (not const) so marker strings are not broken by compile-time folding.</summary>
    public static readonly string EchoSetupVersion = "1.8.30";

    /// <summary>UTF-16 stamp in Ooo.Rhino.rhp for DoodSetup Assert + du.</summary>
    public static string PluginBinaryMarker =>
        string.Concat("[[[OOO_RHP:", EchoSetupVersion, "]]]");
}
