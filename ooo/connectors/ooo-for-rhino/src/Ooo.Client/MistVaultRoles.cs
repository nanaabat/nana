using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Ooo.Client;

public sealed class MistVaultGrantPayload
{
    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("role")]
    public string Role { get; set; } = "";
}

/// <summary>
/// Mist vault roles from Esi session (<c>mist.vault_grants</c>).
/// Mirrors new/esi/lib/ooo/core-token.ts canSetMain / contributor branch-first.
/// </summary>
public static class MistVaultRoles
{
    private static readonly object Gate = new();
    private static readonly Dictionary<string, string> RoleByVault =
        new(StringComparer.Ordinal);
    private static bool _liveEnabled = true; // local Core / unset mist → allow

    public static void CacheSessionMist(EsiPlatformClient.MistSessionPayload? mist)
    {
        if (mist is null) return;
        lock (Gate)
        {
            _liveEnabled = mist.LiveEnabled;
        }
        CacheGrants(mist.VaultGrants);
    }

    public static void CacheGrants(IEnumerable<MistVaultGrantPayload>? grants)
    {
        if (grants is null) return;
        lock (Gate)
        {
            foreach (var g in grants)
            {
                var vaultId = (g.VaultId ?? "").Trim();
                var role = (g.Role ?? "").Trim().ToLowerInvariant();
                if (vaultId.Length == 0 || role.Length == 0) continue;
                RoleByVault[vaultId] = role;
            }
        }
    }

    public static void Clear()
    {
        lock (Gate)
        {
            RoleByVault.Clear();
            _liveEnabled = true;
        }
    }

    /// <summary>Esi mist.live_enabled (feature ring). Local Core without mist payload stays open.</summary>
    public static bool LiveEnabled
    {
        get { lock (Gate) return _liveEnabled; }
    }

    public static string? RoleForVault(string? vaultId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return null;
        var key = vaultId!;
        lock (Gate)
            return RoleByVault.TryGetValue(key, out var role) ? role : null;
    }

    /// <summary>Owner or maintainer may promote / write tl_main.</summary>
    public static bool CanSetMain(string? vaultId)
    {
        var role = RoleForVault(vaultId);
        if (role is null)
        {
            // No Mist claims yet (local-only Core): allow promote UX; Core still enforces when auth is on.
            return true;
        }
        return role is "owner" or "maintainer";
    }

    public static bool CanWriteBranch(string? vaultId)
    {
        var role = RoleForVault(vaultId);
        if (role is null) return true;
        return role is "owner" or "maintainer" or "contributor";
    }

    public static bool CanLiveMutate(string? vaultId) =>
        LiveEnabled && CanWriteBranch(vaultId);

    public static bool CanLiveObserve() => LiveEnabled;
}
