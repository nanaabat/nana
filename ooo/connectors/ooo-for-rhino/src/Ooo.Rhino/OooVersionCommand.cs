using System;
using System.IO;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Print installed OOO / Echo plugin version and compare to esi-test.</summary>
[Guid("C7A3E9F2-1B4D-4F8A-9E6C-2D5A8B7C4E1F")]
public class OooVersionCommand : Command
{
    public override string EnglishName => "OooVersion";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var asm = typeof(OooRhinoPlugin).Assembly;
        var path = asm.Location;
        string fileDate = "(unknown)";
        long fileBytes = 0;
        try
        {
            if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
            {
                var info = new FileInfo(path);
                fileDate = info.LastWriteTime.ToString("u");
                fileBytes = info.Length;
            }
        }
        catch
        {
            // ignore
        }

        RhinoApp.WriteLine("Dood (OOO for Rhino) version");
        RhinoApp.WriteLine($"  Plugin: v{OooPluginInfo.EchoSetupVersion}");
        RhinoApp.WriteLine($"  Assembly: {path}");
        if (fileBytes > 0)
            RhinoApp.WriteLine($"  On disk: {fileBytes:N0} bytes, modified {fileDate}");
        RhinoApp.WriteLine($"  Esi configured: {EsiPlatformClient.IsConfigured}");
        RhinoApp.WriteLine($"  Esi URL: {EsiPlatformClient.AppUrl ?? "(none - run Dood from /dood)"}");

        if (!EsiPlatformClient.IsConfigured)
        {
            RhinoApp.WriteLine("  -> Install Dood from your Esi site (/dood) to enable Studio sync.");
            return Result.Success;
        }

        var appUrl = EsiPlatformClient.AppUrl!.TrimEnd('/');
        _ = Task.Run(async () =>
        {
            try
            {
                using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
                var json = await http.GetStringAsync($"{appUrl}/api/ooo/setup/version").ConfigureAwait(false);
                using var doc = JsonDocument.Parse(json);
                var latest = doc.RootElement.TryGetProperty("version", out var v)
                    ? v.GetString()
                    : null;
                var marker = doc.RootElement.TryGetProperty("plugin_marker_version", out var m)
                    ? m.GetString()
                    : null;

                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (string.IsNullOrWhiteSpace(latest))
                    {
                        RhinoApp.WriteLine("  Latest on server: (could not read)");
                        return;
                    }

                    var compareTo = !string.IsNullOrWhiteSpace(marker) ? marker : latest;
                    var match = string.Equals(compareTo, OooPluginInfo.EchoSetupVersion, StringComparison.Ordinal);
                    RhinoApp.WriteLine($"  Latest Setup on server: v{latest}");
                    if (!string.IsNullOrWhiteSpace(marker))
                        RhinoApp.WriteLine($"  Expected plugin marker: v{marker}");
                    RhinoApp.WriteLine(match
                        ? "  Status: UP TO DATE"
                        : $"  Status: OUT OF DATE - reinstall from {appUrl}/dood");
                }));
            }
            catch (Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"  Latest on server: (check failed - {ex.Message})")));
            }
        });

        return Result.Success;
    }
}
