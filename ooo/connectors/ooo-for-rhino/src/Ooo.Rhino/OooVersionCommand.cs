using System;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Print installed Dood version (quiet).</summary>
[Guid("C7A3E9F2-1B4D-4F8A-9E6C-2D5A8B7C4E1F")]
[CommandStyle(Style.Hidden)]
public class OooVersionCommand : Command
{
    public override string EnglishName => "OooVersion";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        OooLog.Line($"{OooPluginInfo.ProductName} v{OooPluginInfo.EchoSetupVersion}");

        if (!EsiPlatformClient.IsConfigured || string.IsNullOrWhiteSpace(EsiPlatformClient.AppUrl))
            return Result.Success;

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
                        return;

                    var compareTo = !string.IsNullOrWhiteSpace(marker) ? marker : latest;
                    var match = string.Equals(compareTo, OooPluginInfo.EchoSetupVersion, StringComparison.Ordinal);
                    if (!match)
                        OooLog.Line("Update");
                }));
            }
            catch
            {
                // Quiet: no network diagnostics.
            }
        });

        return Result.Success;
    }
}
