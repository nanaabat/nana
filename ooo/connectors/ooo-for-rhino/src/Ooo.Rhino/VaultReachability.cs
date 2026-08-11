using System;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Keeps capture pointed at a Core that still has the vault. Mid-session Core
/// switches (or Render disk wipes) used to surface as raw HttpClient 404s on Copy.
/// </summary>
internal static class VaultReachability
{
    private static readonly TimeSpan OkCacheTtl = TimeSpan.FromSeconds(60);
    private static string? _okProjectId;
    private static DateTime _okUtc;

    /// <summary>
    /// True when the active Core answers /health but the bound vault folder is gone.
    /// <see cref="AccessRecheckService"/> must not clear a pause while this is set.
    /// </summary>
    public static bool IsVaultMissing { get; private set; }

    public static void ClearVaultMissing()
    {
        IsVaultMissing = false;
    }

    /// <summary>Call after OooConnect so EndCommand never needs a vault probe RTT.</summary>
    public static void MarkReachableOk(string projectId)
    {
        if (string.IsNullOrEmpty(projectId)) return;
        ClearVaultMissing();
        _okProjectId = projectId;
        _okUtc = DateTime.UtcNow;
    }

    private static void InvalidateOkCache()
    {
        _okProjectId = null;
        _okUtc = default;
    }

    /// <summary>
    /// EndCommand gate for every Rhino geometry command: never sync HTTP.
    /// Vault probes run from CoreWatch / Idle / Connect, not between builds.
    /// AccessPaused / vault-missing pause Core sync only - local journal + Seal must keep running
    /// (Law 4.8 Seal-after-first).
    /// </summary>
    public static bool AllowCaptureWithoutNetwork(DocumentSession session)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return false;
        _ = session.AccessPaused;
        _ = IsVaultMissing;
        return true;
    }

    /// <summary>
    /// Ensure <paramref name="session"/>.ProjectId exists on the live Core client.
    /// May switch the plugin client to the document vault-anchor Core (same as OooConnect).
    /// Returns false when capture must abort (session already soft-paused).
    /// Not for EndCommand: use <see cref="AllowCaptureWithoutNetwork"/> there.
    /// </summary>
    public static bool EnsureReachable(RhinoDoc doc, DocumentSession session, OooHttpClient client)
    {
        var projectId = session.ProjectId;
        if (string.IsNullOrEmpty(projectId)) return false;

        // Core down: journal-first capture still works; skip vault probe RTT.
        if (CoreWatchService.IsCoreDown)
            return true;

        if (!IsVaultMissing
            && string.Equals(_okProjectId, projectId, StringComparison.Ordinal)
            && DateTime.UtcNow - _okUtc < OkCacheTtl)
            return true;

        var lookup = client.TryGetProjectAsync(projectId).GetAwaiter().GetResult();
        if (lookup.Project is not null)
        {
            MarkReachableOk(projectId);
            return true;
        }

        if (lookup.Unauthorized)
        {
            PauseVault(
                "sync paused (Core auth)",
                "OOO: Core rejected auth for this vault. Re-run Echo Setup from Esi -> /echo, then OooConnect.");
            return false;
        }

        if (!string.IsNullOrWhiteSpace(lookup.TransportError))
        {
            // CoreWatch owns unreachable Core; do not treat as missing vault.
            return true;
        }

        if (!lookup.NotFound && lookup.StatusCode is null)
            return true;

        if (TrySwitchToAnchorCore(doc, projectId, client))
        {
            lookup = client.TryGetProjectAsync(projectId).GetAwaiter().GetResult();
            if (lookup.Project is not null)
            {
                MarkReachableOk(projectId);
                return true;
            }
        }

        var endpoint = client.BaseAddress.ToString().TrimEnd('/');
        PauseVault(
            "vault missing on Core",
            $"OOO: vault '{projectId}' not found on {endpoint}. "
            + "Core sync paused (local History + Seal still work). Confirm this PC uses the same Core "
            + "(tryesi.com -> ooo-esi-main, staging -> ooo-esi-test), run OooConnect, "
            + "or set OOO_ALLOW_EMPTY_RECREATE=1 once if Core disk was intentionally wiped.");
        return false;
    }

    /// <summary>Diagnose a capture HTTP failure; soft-pause on vault 404 instead of raw HttpClient text.</summary>
    public static void HandleCaptureFailure(RhinoDoc doc, DocumentSession session, Exception ex)
    {
        var msg = ex.Message ?? "";
        var looks404 = msg.IndexOf("404", StringComparison.Ordinal) >= 0
            || msg.IndexOf("Not Found", StringComparison.OrdinalIgnoreCase) >= 0;
        if (!looks404 || string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine($"OOO capture error: {msg}");
            return;
        }

        var client = OooRhinoPlugin.Instance?.Client;
        if (client is null)
        {
            RhinoApp.WriteLine($"OOO capture error: {msg}");
            return;
        }

        // Attempt one recovery (wrong live Core vs anchor) before pausing.
        if (EnsureReachable(doc, session, client))
        {
            RhinoApp.WriteLine(
                "OOO: vault is reachable again on Core. Redo the last edit to record it.");
            return;
        }

        // EnsureReachable already paused + messaged when vault is missing.
        if (!IsVaultMissing)
            RhinoApp.WriteLine($"OOO capture error: {msg}");
    }

    /// <summary>Probe connected sessions after /health succeeds; pause when vault folders are gone.</summary>
    public static void WatchConnectedVaults(OooHttpClient client)
    {
        string? missingId = null;
        foreach (var session in DocumentSession.ConnectedSessions())
        {
            if (string.IsNullOrEmpty(session.ProjectId)) continue;
            var lookup = client.TryGetProjectAsync(session.ProjectId!).GetAwaiter().GetResult();
            if (lookup.Project is not null) continue;
            if (lookup.NotFound)
            {
                missingId = session.ProjectId;
                break;
            }
        }

        if (missingId is null)
        {
            if (IsVaultMissing)
            {
                ClearVaultMissing();
                DocumentSession.ClearAccessPause();
            }
            foreach (var session in DocumentSession.ConnectedSessions())
            {
                if (!string.IsNullOrEmpty(session.ProjectId))
                    MarkReachableOk(session.ProjectId!);
            }
            return;
        }

        var endpoint = client.BaseAddress.ToString().TrimEnd('/');
        PauseVault(
            "vault missing on Core",
            $"OOO: vault '{missingId}' not found on {endpoint}. "
            + "Core sync paused (local capture + Seal still work). Run OooConnect "
            + "(or set OOO_ALLOW_EMPTY_RECREATE=1 after a Core wipe).");
    }

    private static bool TrySwitchToAnchorCore(RhinoDoc doc, string projectId, OooHttpClient client)
    {
        if (string.IsNullOrWhiteSpace(doc.Path)) return false;
        if (!VaultAnchor.TryLoad(doc.Path, out var anchor)) return false;
        if (string.IsNullOrWhiteSpace(anchor.OooEndpoint) || string.IsNullOrWhiteSpace(anchor.VaultId))
            return false;
        if (!string.Equals(anchor.VaultId, projectId, StringComparison.Ordinal)) return false;

        var anchorEp = anchor.OooEndpoint!.TrimEnd('/');
        var liveEp = client.BaseAddress.ToString().TrimEnd('/');
        if (string.Equals(anchorEp, liveEp, StringComparison.OrdinalIgnoreCase)) return false;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin is null) return false;
        if (plugin.LocalDevOverrideActive) return false;

        RhinoApp.WriteLine(
            $"OOO: vault not on live Core ({liveEp}) - trying anchor Core {anchorEp} to keep History.");
        plugin.ResetClient(anchorEp);
        if (EsiPlatformClient.IsConfigured)
        {
            try
            {
                var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
                if (gate.Ok && !string.IsNullOrWhiteSpace(gate.CoreToken))
                    plugin.Client!.SetBearerToken(gate.CoreToken);
            }
            catch
            {
                // best-effort token attach
            }
        }

        return plugin.Client is not null;
    }

    private static void PauseVault(string reason, string userLine)
    {
        var first = !IsVaultMissing;
        IsVaultMissing = true;
        InvalidateOkCache();
        DocumentSession.PauseAllAccess(reason);
        if (first)
        {
            RhinoApp.WriteLine(userLine);
            HistoryPanelHost.RefreshAll();
        }
    }
}
