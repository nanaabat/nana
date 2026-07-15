using System;
using System.Collections.Generic;
using System.IO;

namespace Ooo.Client;

/// <summary>
/// Detect locally enabled OOO products from setup files / env (for x-ooo-local-products).
/// </summary>
public static class LocalOooProducts
{
    public static string DetectCsv()
    {
        var list = new List<string>(5);
        if (IsEchoEnabled()) list.Add("echo");
        if (EsiPlatformClient.IsOrwdConfigured || EnvTruthy("OOO_FORWARD")) list.Add("orwd");
        if (EsiPlatformClient.IsMistConfigured || EnvTruthy("OOO_MIST")) list.Add("mist");
        if (FileExists("inum-setup.json") || EnvTruthy("OOO_INUM")) list.Add("inum");
        if (FileExists("trace-setup.json") || EnvTruthy("OOO_TRACE")) list.Add("trace");
        return list.Count == 0 ? "" : string.Join(",", list);
    }

    private static bool IsEchoEnabled() => EnvTruthy("OOO_MVP1B");

    private static bool EnvTruthy(string name)
    {
        var v = Environment.GetEnvironmentVariable(name);
        return string.Equals(v, "1", StringComparison.Ordinal)
               || string.Equals(v, "true", StringComparison.OrdinalIgnoreCase);
    }

    private static bool FileExists(string basename)
    {
        try
        {
            var path = Path.Combine(EsiPlatformClient.ConfigDir(), basename);
            return File.Exists(path) && new FileInfo(path).Length > 10;
        }
        catch
        {
            return false;
        }
    }
}
