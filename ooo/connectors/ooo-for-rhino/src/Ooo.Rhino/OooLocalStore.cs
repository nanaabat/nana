using System;
using System.IO;

namespace Ooo.Rhino;

/// <summary>
/// Per-machine local store for OOO's memory infrastructure — recovery journal, learning journal, and
/// sandbox scratch. Lives under %LOCALAPPDATA%/Ooo so it survives Rhino restarts and CAD crashes, which
/// is exactly what the orphan-recovery scenarios depend on.
/// </summary>
internal static class OooLocalStore
{
    internal static string Root
    {
        get
        {
            var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(baseDir))
                baseDir = Path.GetTempPath();
            var dir = Path.Combine(baseDir, "Ooo");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    internal static string PathFor(string fileName) => Path.Combine(Root, fileName);
}
