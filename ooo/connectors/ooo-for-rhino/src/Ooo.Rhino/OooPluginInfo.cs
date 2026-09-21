namespace Ooo.Rhino;

/** Keep in sync with new/esi/lib/rhino/echo-setup-version.ts */
internal static class OooPluginInfo
{
    public const string EchoSetupVersion = "1.8.27";

    /// <summary>
    /// Distinct UTF-16 stamp embedded in Ooo.Rhino.rhp for EchoSetup Assert + du.
    /// Do not put the bare version after a letter (e.g. v1.8.x) — word-boundary
    /// scanners miss that and can report the unrelated 1.0.0-mvp protocol string.
    /// </summary>
    public const string PluginBinaryMarker = "[[[OOO_RHP:1.8.27]]]";
}
