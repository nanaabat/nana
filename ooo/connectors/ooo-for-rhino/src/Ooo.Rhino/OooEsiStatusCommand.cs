using System;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Print Esi Echo sync status for the active document (diagnostics).</summary>
[CommandStyle(Style.Hidden)]
[Guid("B4E8F2A1-6C3D-4E5F-9A2B-1D0C8E7F6A5B")]
public class OooEsiStatusCommand : Command
{
    public override string EnglishName => "OooEsiStatus";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var vaultId = session.ProjectId;

        RhinoApp.WriteLine("OOO <-> Esi status");
        RhinoApp.WriteLine($"  Echo configured: {EsiPlatformClient.IsConfigured}");
        RhinoApp.WriteLine($"  Active host profile: {EsiPlatformClient.ActiveProfileId ?? "(none)"}");
        var saved = EsiPlatformClient.ListSavedProfileIds();
        RhinoApp.WriteLine(
            saved.Count == 0
                ? "  Saved profiles: (none)"
                : $"  Saved profiles: {string.Join(", ", saved)}");
        RhinoApp.WriteLine($"  App URL: {EsiPlatformClient.AppUrl ?? "(none)"}");
        RhinoApp.WriteLine($"  Core: {EsiPlatformClient.ConfiguredCoreEndpoint ?? "(none)"}");
        RhinoApp.WriteLine($"  Signed in: {!string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken)}");
        RhinoApp.WriteLine($"  Refresh token: {!string.IsNullOrWhiteSpace(EsiPlatformClient.RefreshToken)}");
        RhinoApp.WriteLine(
            EsiPlatformClient.HasDeviceLease
                ? $"  Device lease: yes (expires {EsiPlatformClient.DeviceLeaseExpiresAt ?? "unknown"})"
                : "  Device lease: no (OooConnect after a live sign-in writes the AWS permit)");
        if (!string.IsNullOrWhiteSpace(EsiPlatformClient.LastRefreshFailure))
            RhinoApp.WriteLine($"  Last refresh failure: {EsiPlatformClient.LastRefreshFailure}");
        RhinoApp.WriteLine($"  Vault id: {vaultId ?? "(not connected)"}");
        if (session.AccessPaused)
            RhinoApp.WriteLine($"  Access paused: {session.AccessPausedReason ?? "yes"}");
        RhinoApp.WriteLine($"  Timeline head: {session.TimelineHead ?? "(none)"}");
        RhinoApp.WriteLine("  Tip: OooEsiHost List | EsiTest | Tryesi to switch hosts without re-setup.");

        if (string.IsNullOrWhiteSpace(vaultId))
        {
            RhinoApp.WriteLine("  → Run OooConnect on a saved file first.");
            return Result.Success;
        }

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, session.EsiProjectId);
        RhinoApp.WriteLine($"  Esi project id: {esiProjectId ?? "(not linked)"}");

        if (!EsiPlatformClient.IsConfigured)
            return Result.Success;
        if (string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken)
            && !EsiPlatformClient.HasDeviceLease)
            return Result.Success;

        _ = Task.Run(async () =>
        {
            try
            {
                if (!EsiPlatformClient.HasDeviceLease)
                {
                    var refreshed = await EsiPlatformClient.TryRefreshAccessTokenAsync().ConfigureAwait(false);
                    if (refreshed)
                    {
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                            RhinoApp.WriteLine("  Token: refreshed OK")));
                    }
                }
                else
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        RhinoApp.WriteLine("  Token: using AWS device lease (GoTrue not rotated)")));
                }

                var gate = await EsiPlatformClient.EnsureConnectAllowedAsync().ConfigureAwait(false);
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (gate.Ok)
                        RhinoApp.WriteLine($"  Session: ready - Core {gate.OooEndpoint}");
                    else
                        RhinoApp.WriteLine($"  Session: blocked - {gate.Message}");
                }));

                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    var link = await EsiPlatformClient.LinkVaultAsync(vaultId, ConnectService.VaultTitleFromDocument(doc))
                        .ConfigureAwait(false);
                    esiProjectId = link?.EsiProjectId;
                }

                if (!string.IsNullOrWhiteSpace(esiProjectId))
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        RhinoApp.WriteLine($"  Link: OK → project {esiProjectId}")));
                }
                else
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        RhinoApp.WriteLine("  Link: missing — run OooConnect")));
                }
            }
            catch (System.Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"  Ping failed — {ex.Message}")));
            }
        });

        return Result.Success;
    }
}
