namespace Ooo.Rhino;

/** Keep in sync with new/esi/lib/rhino/echo-setup-version.ts */
internal static class OooPluginInfo
{
    public const string EchoSetupVersion = "1.8.29";

    /// <summary>
    /// Distinct UTF-16 stamp embedded in Ooo.Rhino.rhp for DoodSetup Assert + du.
    /// Built at runtime so the full x.y.z is always present (compile-time literal was
    /// mangled to [[[OOO_RHP:\a]]] in Release builds).
    /// </summary>
    public static string PluginBinaryMarker =>
        "[[[OOO_RHP:" + EchoSetupVersion + "]]]";
}
