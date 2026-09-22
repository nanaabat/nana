using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// One place to bind OOO vault_id → Esi project_id (cloud backup).
/// Tip CAD already linked; viewport stills + chronicle outbox must use the same path
/// so lease-only Connect + unsaved sheets still mirror to tryesi.
/// </summary>
internal static class EsiVaultLinkEnsure
{
    /// <summary>
    /// Resolve or create the Esi project link. Stamps session.EsiProjectId when session is provided.
    /// </summary>
    public static async Task<string?> EnsureEsiProjectIdAsync(
        string vaultId,
        string? titleHint = null,
        DocumentSession? session = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return null;
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
            return null;
        if (!EsiPlatformClient.HasCadAuth) return null;

        var resolved = EsiPlatformClient.ResolveEsiProjectId(vaultId, session?.EsiProjectId);
        if (!string.IsNullOrWhiteSpace(resolved))
        {
            if (session is not null) session.EsiProjectId = resolved;
            return resolved;
        }

        var title = ResolveLinkTitle(session, titleHint);
        var link = await EsiPlatformClient.LinkVaultAsync(vaultId, title, ct).ConfigureAwait(false);
        resolved = link?.EsiProjectId
            ?? EsiPlatformClient.ResolveEsiProjectId(vaultId, null);
        if (!string.IsNullOrWhiteSpace(resolved) && session is not null)
            session.EsiProjectId = resolved;
        return resolved;
    }

    /// <summary>Fire-and-forget ensure + outbox flush (Seal / Connect races).</summary>
    public static void EnsureFireAndForget(
        DocumentSession session,
        string vaultId,
        string? titleHint = null)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return;
        _ = Task.Run(async () =>
        {
            try
            {
                await EnsureEsiProjectIdAsync(vaultId, titleHint, session).ConfigureAwait(false);
                EsiOutboxFlushService.RequestFlush("link-ensure");
            }
            catch
            {
                /* never block modeling */
            }
        });
    }

    internal static string ResolveLinkTitle(DocumentSession? session, string? titleHint)
    {
        if (!string.IsNullOrWhiteSpace(titleHint)
            && !ConnectService.IsPlaceholderVaultTitle(titleHint))
            return titleHint!.Trim();
        if (session is not null
            && !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle))
            return session.VaultDisplayTitle!.Trim();
        var folder = ConnectService.FolderNameForVault(session?.ConnectedDocumentPath);
        if (!string.IsNullOrWhiteSpace(folder)) return folder!;
        return "Vault";
    }
}
