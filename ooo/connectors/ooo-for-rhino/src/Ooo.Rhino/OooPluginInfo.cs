namespace Ooo.Rhino;

/** Keep in sync with new/esi/lib/rhino/echo-setup-version.ts */
internal static class OooPluginInfo
{
    /// <summary>
    /// Keep as a single readonly literal (not Concat/interpolation). Runtime-built
    /// markers never appear as contiguous UTF-16 in Release .rhp, so DoodSetup Assert
    /// fails with "could not read a version stamp".
    /// </summary>
    public static readonly string EchoSetupVersion = "1.8.33";

    /// <summary>
    /// Full stamp must be ONE string literal so [[[OOO_RHP:x.y.z]]] bytes exist in the .rhp.
    /// Bump with EchoSetupVersion — do not build via Concat.
    /// </summary>
    public static readonly string PluginBinaryMarker = "[[[OOO_RHP:1.8.33]]]";

    /// <summary>Boot line — contiguous "Dood v1.8.33" for installer / du scanners.</summary>
    public static readonly string BootBanner = "Dood v1.8.33 · powered by ooo";
}
