using System;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino; // CI retrigger dual host profiles


/// <summary>
/// Flip active Esi host profile (esi-test vs tryesi) without wiping the other auth.
/// Does not migrate vaults across Cores - reconnect on the new host.
/// </summary>
internal static class EsiHostSwitchService
{
    public static Result Activate(string profileId, bool quiet = false)
    {
        var id = (profileId ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(id))
        {
            if (!quiet) RhinoApp.WriteLine("OOO: Esi host id required (esi-test or tryesi).");
            return Result.Failure;
        }

        if (!EsiPlatformClient.ProfileExists(id))
        {
            var hint = id == "esi-test"
                ? "Run Echo Setup once from esi-test (or m7k9n2), then switch here."
                : id == "tryesi"
                    ? "Run Echo Setup once from tryesi.com, then switch here."
                    : $"No saved profile '{id}'. Run Echo Setup on that Esi host first.";
            if (!quiet) RhinoApp.WriteLine($"OOO: {hint}");
            return Result.Failure;
        }

        var previous = EsiPlatformClient.ActiveProfileId ?? "(none)";
        if (string.Equals(previous, id, StringComparison.OrdinalIgnoreCase))
        {
            if (!quiet)
                RhinoApp.WriteLine($"OOO: Esi host already {id} ({ShortCore(EsiPlatformClient.ConfiguredCoreEndpoint)}).");
            return Result.Nothing;
        }

        if (!EsiPlatformClient.ActivateProfile(id))
        {
            if (!quiet) RhinoApp.WriteLine($"OOO: could not activate Esi host profile '{id}'.");
            return Result.Failure;
        }

        SoftDisconnectAllDocs();
        DocumentSession.ClearAccessPause();

        var plugin = OooRhinoPlugin.Instance;
        var core = EsiPlatformClient.ConfiguredCoreEndpoint;
        if (!string.IsNullOrWhiteSpace(core) && plugin?.Client is not null)
            plugin.ResetClient(core!);

        var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
        if (gate.Ok && !string.IsNullOrWhiteSpace(gate.CoreToken) && plugin?.Client is not null)
        {
            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint.TrimEnd('/'),
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint);
            }

            plugin.Client.SetBearerToken(gate.CoreToken);
        }

        var coreLabel = ShortCore(gate.OooEndpoint ?? core);
        if (!quiet)
        {
            RhinoApp.WriteLine(
                $"OOO: Esi host -> {id} ({coreLabel}). Pick a vault or OooConnect on this host.");
            if (!gate.Ok && !string.IsNullOrWhiteSpace(gate.Message))
                RhinoApp.WriteLine($"OOO: session note - {gate.Message}");
        }

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }

    public static void PrintStatus()
    {
        var active = EsiPlatformClient.ActiveProfileId ?? "(none)";
        RhinoApp.WriteLine($"OOO: active Esi host = {active}");
        RhinoApp.WriteLine($"  App URL: {EsiPlatformClient.AppUrl ?? "(none)"}");
        RhinoApp.WriteLine($"  Core: {EsiPlatformClient.ConfiguredCoreEndpoint ?? "(none)"}");
        var saved = EsiPlatformClient.ListSavedProfileIds();
        if (saved.Count == 0)
        {
            RhinoApp.WriteLine("  Saved profiles: (none) - run Echo Setup on esi-test and/or tryesi.");
            return;
        }

        RhinoApp.WriteLine("  Saved profiles:");
        foreach (var id in EsiPlatformClient.KnownProfileIds)
        {
            var mark = EsiPlatformClient.ProfileExists(id) ? "ok" : "missing (run Echo Setup)";
            var star = string.Equals(id, active, StringComparison.OrdinalIgnoreCase) ? "*" : " ";
            RhinoApp.WriteLine($"   {star} {id} - {mark}");
        }

        foreach (var id in saved)
        {
            if (Array.IndexOf(EsiPlatformClient.KnownProfileIds, id) >= 0) continue;
            var star = string.Equals(id, active, StringComparison.OrdinalIgnoreCase) ? "*" : " ";
            RhinoApp.WriteLine($"   {star} {id}");
        }
    }

    private static void SoftDisconnectAllDocs()
    {
        OfflineGapGuards.ReleaseInstanceLock();
        foreach (var session in DocumentSession.ConnectedSessions())
        {
            session.ProjectId = null;
            session.EsiProjectId = null;
            session.EsiProjectUrl = null;
            session.ConnectedDocumentPath = null;
            session.TimelineHead = null;
            session.TimelineId = "tl_main";
            session.LandedRecordId = null;
            session.LandedRecordLabel = null;
            session.ViewingRecordId = null;
            session.SyncedRecordId = null;
            session.HistoryPreviewActive = false;
            session.AccessPaused = false;
            session.AccessPausedReason = null;
        }
    }

    private static string ShortCore(string? endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint)) return "no Core URL yet";
        try
        {
            return new Uri(endpoint.Trim()).Host;
        }
        catch
        {
            return endpoint!.Trim();
        }
    }
}
