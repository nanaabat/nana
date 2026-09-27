namespace Ooo.Rhino;

/** Keep in sync with new/esi/lib/rhino/echo-setup-version.ts */
internal static class OooPluginInfo
{
    /// <summary>
    /// Keep as a single readonly literal (not Concat/interpolation). Runtime-built
    /// markers never appear as contiguous UTF-16 in Release .rhp, so DoodSetup Assert
    /// fails with "could not read a version stamp".
    /// </summary>
    public static readonly string EchoSetupVersion = "1.8.64";

    /// <summary>
    /// Full stamp must be ONE string literal so [[[OOO_RHP:x.y.z]]] bytes exist in the .rhp.
    /// Bump with EchoSetupVersion - do not build via Concat.
    /// </summary>
    public static readonly string PluginBinaryMarker = "[[[OOO_RHP:1.8.64]]]";

    /// <summary>User-facing product name (say it like dude).</summary>
    public const string ProductName = "Doud";

    /// <summary>Boot line - contiguous "Doud v1.8.64" for installer / du scanners.</summary>
    public static readonly string BootBanner = "Doud v1.8.64 · powered by ooo";
}
