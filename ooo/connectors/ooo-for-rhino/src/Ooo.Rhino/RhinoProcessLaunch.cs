using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Launch a new Rhino process with a .3dm path (Windows Rhino.exe / Mac Rhino.app).
/// </summary>
internal static class RhinoProcessLaunch
{
    public static bool TryOpenDocument(string documentPath)
    {
        try
        {
            var dir = RhinoApp.GetExecutableDirectory();
            if (RuntimeInformation.IsOSPlatform(OSPlatform.OSX))
                return TryOpenOnMac(dir.FullName, documentPath);

            var exe = Path.Combine(dir.FullName, "Rhino.exe");
            if (!File.Exists(exe))
                exe = Path.Combine(dir.FullName, "Rhino8.exe");
            if (!File.Exists(exe))
                return false;

            Process.Start(new ProcessStartInfo
            {
                FileName = exe,
                Arguments = $"\"{documentPath}\"",
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static bool TryOpenOnMac(string executableDir, string documentPath)
    {
        // GetExecutableDirectory is typically …/Rhino 8.app/Contents/MacOS
        foreach (var name in new[] { "Rhinoceros", "Rhino" })
        {
            var binary = Path.Combine(executableDir, name);
            if (!File.Exists(binary)) continue;

            Process.Start(new ProcessStartInfo
            {
                FileName = binary,
                Arguments = $"\"{documentPath}\"",
                UseShellExecute = false,
            });
            return true;
        }

        var app = FindRhinoAppBundle(executableDir);
        if (app is null)
            return false;

        // open -n starts a new instance; pass the .3dm as an argument to the app.
        Process.Start(new ProcessStartInfo
        {
            FileName = "/usr/bin/open",
            Arguments = $"-n -a \"{app}\" \"{documentPath}\"",
            UseShellExecute = false,
        });
        return true;
    }

    private static string? FindRhinoAppBundle(string startDir)
    {
        var current = startDir;
        for (var i = 0; i < 6 && !string.IsNullOrEmpty(current); i++)
        {
            if (current.EndsWith(".app", StringComparison.OrdinalIgnoreCase)
                && Directory.Exists(current))
                return current;
            current = Path.GetDirectoryName(current) ?? "";
        }

        foreach (var candidate in new[]
                 {
                     "/Applications/Rhino 8.app",
                     "/Applications/RhinoAPP.app",
                 })
        {
            if (Directory.Exists(candidate))
                return candidate;
        }

        return null;
    }
}
