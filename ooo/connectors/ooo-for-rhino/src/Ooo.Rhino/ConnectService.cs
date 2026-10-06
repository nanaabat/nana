using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Bind a Rhino document to an OOO vault (connect + vault anchor).</summary>
public static class ConnectService
{
    /// <param name="explicitVaultPick">
    /// True when the user picked a vault (History dropdown / OooVaults). Missing Core shells
    /// are recreated under the same id; failed switch restores the previous binding.
    /// </param>
    /// <param name="bindAsNewSheet">
    /// True for Vault → NewSheet: bind this canvas as a fresh sheet under the vault.
    /// History Seals/Moments start empty for this sheet (ADR-016 / Law 5).
    /// </param>
    public static Result Connect(
        RhinoDoc doc,
        string? projectIdOverride = null,
        string? projectNameForCreate = null,
        bool quiet = false,
        bool explicitVaultPick = false,
        bool bindAsNewSheet = false)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            if (!quiet) OooLog.Line("OOO client not initialized.");
            return Result.Failure;
        }

        if (!quiet)
            OooLog.Line("OOO: connecting...");

        var oooApi = Environment.GetEnvironmentVariable("OOO_API");
        var localDevBypass = CoreEndpointPolicy.AllowsLocalDevBypass(
            oooApi,
            EsiPlatformClient.IsConfigured);
        var useHostedEsi = EsiPlatformClient.IsConfigured && !localDevBypass;

        if (!useHostedEsi && !localDevBypass)
        {
            if (!quiet)
            {
                OooLog.Line(
                    "OOO beta: Sign in at Esi → Get OOO → Set up this PC (installs plugin + authorizes).");
            }
            return Result.Failure;
        }

        EsiPlatformClient.OooSessionResponse? esiSession = null;
        if (useHostedEsi)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                if (!quiet) OooLog.Line($"OOO: {gate.Message}");
                return Result.Failure;
            }

            esiSession = gate.Session;

            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint,
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint!);
                if (!quiet) OooLog.Line($"OOO: using Esi Core endpoint → {gate.OooEndpoint}");
            }

            // Hosted Core requires the short-lived token minted for this (active) subscription.
            plugin.Client.SetBearerToken(gate.CoreToken);
            AccessRecheckService.Start();
            VaultReachability.ClearVaultMissing();
            DocumentSession.ClearAccessPause();
        }

        // Wake hosted Core before vault/history RPCs (cold Render used to freeze Rhino ~60-100s).
        var wakeBudget = plugin.Client.IsRecentlyAwake(TimeSpan.FromMinutes(10))
            ? TimeSpan.FromSeconds(3)
            : TimeSpan.FromSeconds(45);
        if (!quiet)
        {
            OooLog.Line(
                wakeBudget <= TimeSpan.FromSeconds(5)
                    ? "OOO: Core warm from earlier check."
                    : $"OOO: checking Core ({plugin.Client.BaseAddress.ToString().TrimEnd('/')})...");
        }
        var coreUp = plugin.Client.WakeAsync(wakeBudget).GetAwaiter().GetResult();
        if (!coreUp)
        {
            if (!quiet)
            {
                OooLog.Line(
                    "OOO: Core did not answer within 45s. "
                    + "Check Echo cloud URL in Doud, then retry Connect (dc).");
            }
            return Result.Failure;
        }
        if (!quiet)
            OooLog.Line("OOO: Core ready.");

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var envProject = Environment.GetEnvironmentVariable("OOO_PROJECT_ID");

        // Identity priority (dual-laptop Download / Fork Open Exact):
        //   explicit arg  >  per-file sidecar (path-validated; fork_rebind wins over parent tip stamp)
        //   >  in-file embedded id  >  folder vault.json  >  same-path session  >  OOO_PROJECT_ID  >  create.
        string? projectId = null;
        var hasEmbedded = OooDocumentIdentity.TryGetVaultId(doc, out var embeddedId);
        // Declare before TryLoad so CS0165 cannot fire when hasSidecar gates use.
        VaultAnchor pathAnchor = new VaultAnchor();
        var hasSidecar = !string.IsNullOrWhiteSpace(doc.Path)
            && VaultAnchor.TryLoad(doc.Path, out pathAnchor);
        var hadSidecarAtConnect = hasSidecar;

        if (!string.IsNullOrWhiteSpace(projectIdOverride))
        {
            projectId = projectIdOverride;
            // Keep vault display title from folder home (Ooo); do not fall back to sheet filename.
            if (!string.IsNullOrWhiteSpace(doc.Path)
                && VaultHome.TryLoadNearDocument(doc.Path, out var homeFromOverride)
                && string.Equals(homeFromOverride.VaultId, projectId, StringComparison.Ordinal)
                && !string.IsNullOrWhiteSpace(homeFromOverride.Label))
            {
                session.VaultDisplayTitle = homeFromOverride.Label;
            }
        }
        else if (hasSidecar)
        {
            projectId = pathAnchor.VaultId;
            session.EsiProjectId = !string.IsNullOrWhiteSpace(pathAnchor.EsiProjectId)
                ? pathAnchor.EsiProjectId
                : EsiPlatformClient.EsiProjectIdFromUrl(pathAnchor.EsiProjectUrl);
            if (!string.IsNullOrWhiteSpace(pathAnchor.TimelineId))
                session.TimelineId = pathAnchor.TimelineId.Trim();
            if (!string.IsNullOrWhiteSpace(pathAnchor.KnifeFromHostPath))
                session.KnifeFromHostPath = pathAnchor.KnifeFromHostPath.Trim();
            if (!string.IsNullOrWhiteSpace(pathAnchor.KnifeFromRecordId))
                session.KnifeFromRecordId = pathAnchor.KnifeFromRecordId.Trim();
            if (!quiet)
            {
                var rebind = hasEmbedded
                    && !string.Equals(embeddedId, pathAnchor.VaultId, StringComparison.Ordinal);
                OooLog.Line(
                    rebind
                        ? $"OOO: vault bind beside this file → {BranchService.ShortVaultId(projectId)} "
                          + "(Fork / Download rebind; tip stamp was a different vault)."
                        : $"OOO: vault for this file → {BranchService.ShortVaultId(projectId)}");
                OooLog.Debug(
                    $"OOO: anchor file → {VaultAnchor.ConfigPathForDocument(doc.Path) ?? VaultAnchor.LegacyConfigPathForDocument(doc.Path)}");
                if (session.IsKnifedChild)
                {
                    OooLog.Line(
                        $"OOO Knife: soft-linked from {System.IO.Path.GetFileName(session.KnifeFromHostPath)} "
                        + $"(cut {BranchService.ShortRecordId(session.KnifeFromRecordId ?? "")}). "
                        + "Compare Looking = parent tip; Zip marries back.");
                }
            }
        }
        else if (hasEmbedded && EmbeddedIdentityAppliesHere(doc, out _))
        {
            projectId = embeddedId;
            if (!quiet)
                OooLog.Line($"OOO: identity embedded in this .3dm → {BranchService.ShortVaultId(projectId)}");
        }
        else
        {
            // The embedded id, if any, belongs to another file (Save-As/copy) — do not inherit it.
            if (!quiet && hasEmbedded && EmbeddedIdentityAppliesHere(doc, out var staleSource) == false
                && staleSource is not null)
            {
                OooLog.Line(
                    $"OOO: this .3dm looks like a Save-As/copy of '{staleSource}' (which still exists) - "
                    + "creating a separate project so the two files' histories stay isolated.");
            }

            if (!string.IsNullOrWhiteSpace(doc.Path)
                && VaultHome.TryLoadNearDocument(doc.Path, out var vaultHome))
            {
                // Folder-linked vault: inherit on open/save when this sheet has no per-file anchor yet.
                projectId = vaultHome.VaultId;
                session.EsiProjectUrl = vaultHome.EsiProjectUrl ?? session.EsiProjectUrl;
                session.EsiProjectId = EsiPlatformClient.EsiProjectIdFromUrl(session.EsiProjectUrl)
                    ?? session.EsiProjectId;
                if (!string.IsNullOrWhiteSpace(vaultHome.Label))
                    session.VaultDisplayTitle = vaultHome.Label;
                if (!quiet)
                    OooLog.Line(
                        $"OOO: vault home folder → {BranchService.ShortVaultId(projectId)}"
                        + (string.IsNullOrWhiteSpace(vaultHome.Label) ? "" : $" \"{vaultHome.Label}\""));
            }
            else if (!string.IsNullOrWhiteSpace(session.ProjectId)
                && VaultAnchor.HostPathsEqual(session.ConnectedDocumentPath, doc.Path))
            {
                projectId = session.ProjectId;
                if (!quiet)
                    OooLog.Line($"OOO: reusing session vault {BranchService.ShortVaultId(projectId)}");
            }
            else if (!hasEmbedded && !string.IsNullOrWhiteSpace(envProject))
            {
                // Only fall back to the global env id for files with NO identity of their own — never
                // for a Save-As/copy that already carries (a stale) embedded id.
                projectId = envProject!;
                if (!quiet)
                    OooLog.Line(
                        $"OOO: using global OOO_PROJECT_ID={BranchService.ShortVaultId(projectId)} "
                        + "(fallback - this file has no identity yet). "
                        + "Each saved file will then keep its own embedded identity.");
            }
        }

        var createdFreshVault = false;
        var joinedPendingOooVault = false;
        if (string.IsNullOrWhiteSpace(projectId)
            && PendingVaultCheckout.TryGet(out var pendingId, out var pendingFolder, out var pendingLabel, out _))
        {
            var unsaved = string.IsNullOrWhiteSpace(doc.Path);
            var underPending = !unsaved
                && VaultHome.DocumentIsUnderFolder(doc.Path, pendingFolder);
            var sameDoc = PendingVaultCheckout.MatchesDocument(doc.RuntimeSerialNumber);
            // Also honor folder .tv when Save As landed in the Ooo folder (serial can change).
            var homeMatchesPending = !unsaved
                && VaultHome.TryLoadNearDocument(doc.Path, out var homeNear)
                && string.Equals(homeNear.VaultId, pendingId, StringComparison.Ordinal);

            if (underPending || homeMatchesPending || (sameDoc && unsaved) || (sameDoc && underPending))
            {
                projectId = pendingId;
                joinedPendingOooVault = true;
                if (!string.IsNullOrWhiteSpace(pendingLabel))
                    session.VaultDisplayTitle = pendingLabel;
                else if (homeMatchesPending
                    && VaultHome.TryLoadNearDocument(doc.Path, out var homeLabel)
                    && !string.IsNullOrWhiteSpace(homeLabel.Label))
                {
                    session.VaultDisplayTitle = homeLabel.Label;
                }
                if (!quiet)
                {
                    OooLog.Line(
                        $"OOO: joining vault from Ooo → {BranchService.ShortVaultId(projectId)}"
                        + (string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
                            ? ""
                            : $" \"{session.VaultDisplayTitle}\""));
                    if (unsaved)
                    {
                        OooLog.Line(
                            $"OOO: still Save As into {pendingFolder} so this sheet stays with the local vault.");
                    }
                }
            }
            else if (sameDoc)
            {
                // Same canvas that ran Ooo, but the file may still sit outside that folder.
                // Bind this folder (or stay pending if unsaved). Never mint a second vault.
                projectId = pendingId;
                joinedPendingOooVault = true;
                if (!string.IsNullOrWhiteSpace(pendingLabel))
                    session.VaultDisplayTitle = pendingLabel;
                if (!quiet)
                {
                    OooLog.Line(
                        $"Doud: joining vault \"{(string.IsNullOrWhiteSpace(pendingLabel) ? BranchService.ShortVaultId(projectId) : pendingLabel)}\".");
                    if (unsaved)
                    {
                        OooLog.Line(
                            $"Doud: save this sheet so the vault home can live next to the file ({pendingFolder}).");
                    }
                    else
                    {
                        OooLog.Line(
                            "Doud: using this folder as the vault home.");
                    }
                }
            }
        }

        // No local bind yet: mint a new vault. To join an existing Esi vault, pick it in the
        // vault list (dropdown / OooVaults) — Connect does not refuse create when Esi already
        // has vaults (people know to pick when they mean join).

        if (string.IsNullOrWhiteSpace(projectId))
        {
            if (!quiet)
            {
                OooLog.Line(
                    "Doud: this file has no vault yet. Creating a new one.");
                OooLog.Line(
                    "OOO: if Rhino crashed on an unsaved file later, use OooRecover.");
            }

            if (!quiet && !string.IsNullOrWhiteSpace(doc.Path))
            {
                var legacyPath = VaultAnchor.LegacyConfigPathForDocument(doc.Path);
                if (legacyPath is not null && File.Exists(legacyPath))
                {
                    OooLog.Line(
                        "OOO: folder anchor belongs to another file - creating a new project for this .3dm.");
                }
            }

            // Prefer vault / folder name over the sheet filename so Connect does not mint a
            // second vault named after the .3dm when Ooo already made the project home.
            var name = ResolveFreshVaultName(doc, projectNameForCreate);
            try
            {
                var created = plugin.Client.CreateProjectAsync(name).GetAwaiter().GetResult();
                projectId = created.ProjectId;
                createdFreshVault = true;
                session.VaultDisplayTitle = name;
                PrepareFreshEchoCheckout(doc, session, plugin.Client, projectId, name, quiet);
                if (!quiet)
                    OooLog.Line(
                    $"Doud: created vault {BranchService.ShortVaultId(projectId)} \"{name}\"");
            }
            catch (Exception ex)
            {
                if (!quiet) OooLog.Line($"OOO create project failed: {ex.Message}");
                return Result.Failure;
            }
        }

        if (string.IsNullOrWhiteSpace(projectId))
        {
            if (!quiet) OooLog.Line("OOO connect failed: could not resolve a project id.");
            return Result.Failure;
        }

        // Firewall: sandbox projects are an isolated self-test namespace and must never be bound to a
        // live document (that is how learning experiments stay walled off from real user history).
        if (SandboxGuard.IsSandbox(projectId))
        {
            if (!quiet)
                OooLog.Line("OOO: refusing to connect a live document to a sandbox project.");
            return Result.Failure;
        }

        // Snapshot prior binding so a failed Vault dropdown switch does not wipe Working.
        var priorProjectId = session.ProjectId;
        var priorConnectedPath = session.ConnectedDocumentPath;
        var priorHead = session.TimelineHead;
        var priorTimeline = session.TimelineId;
        var priorEsi = session.EsiProjectId;
        var priorEsiUrl = session.EsiProjectUrl;
        var priorTitle = session.VaultDisplayTitle;
        var priorSheetId = session.EchoSheetId;
        var priorSheetPath = session.EchoSheetPath;
        var priorNewSheet = session.IsNewSheetBind;
        var priorSheetExclusive = session.SheetHistoryExclusiveAfter;
        var switchingAway = explicitVaultPick
            && !string.IsNullOrWhiteSpace(priorProjectId)
            && !string.Equals(priorProjectId, projectId, StringComparison.Ordinal);

        // MEMORY #2: one connected OOO session per vault file path on this machine.
        if (!OfflineGapGuards.TryAcquireInstanceLock(projectId, doc.Path))
            return Result.Failure;

        session.ProjectId = projectId;
        session.Actor = CollabBranch.ActorHandle(
            esiSession?.ActorHandle,
            esiSession?.UserId,
            Environment.UserName);
        session.LandedRecordId = null;
        session.ViewingRecordId = null;
        // Fresh bind: the file on screen is taken as the tip. A reconnect to the same vault keeps
        // canvas truth (a committed past Land must not be forgotten by Connect).
        if (bindAsNewSheet || switchingAway || !string.Equals(priorProjectId, projectId, StringComparison.Ordinal))
            session.WorkingRecordId = null;
        // Drop Seal show/hide cache when (re)binding a vault or switching sheets.
        if (switchingAway && !string.IsNullOrWhiteSpace(priorProjectId))
            SealGeometryCache.InvalidateVault(priorProjectId, doc);
        SealGeometryCache.InvalidateVault(projectId, doc);
        // NewSheet is never a branch: always bind Working on main (same vault, fresh sheet).
        // Same-vault NewSheet used to keep a prior explore/knife TimelineId and look like a fork.
        if (bindAsNewSheet || switchingAway)
        {
            BranchService.ClearPastEditSticky(session);
            session.TimelineId = TimelineFamily.RootTimelineId;
            session.TimelineHead = null;
            session.SyncedRecordId = null;
            if (switchingAway)
                session.GenesisRecordId = null;
            if (bindAsNewSheet)
                session.HistoryPreviewActive = false;
        }

        try
        {
            // If this file already has a vault, prefer the Core URL stamped on the anchor when the
            // live Esi session points elsewhere - switching Cores is what made History look wiped.
            if (!string.IsNullOrWhiteSpace(doc.Path)
                && !plugin.LocalDevOverrideActive
                && VaultAnchor.TryLoad(doc.Path, out var reconnectAnchor)
                && !string.IsNullOrWhiteSpace(reconnectAnchor.OooEndpoint)
                && !string.IsNullOrWhiteSpace(reconnectAnchor.VaultId)
                && string.Equals(reconnectAnchor.VaultId, projectId, StringComparison.Ordinal))
            {
                var anchorEp = reconnectAnchor.OooEndpoint!.TrimEnd('/');
                var liveEp = plugin.Client.BaseAddress.ToString().TrimEnd('/');
                if (!string.Equals(anchorEp, liveEp, StringComparison.OrdinalIgnoreCase))
                {
                    var onLive = plugin.Client.TryGetProjectAsync(projectId).GetAwaiter().GetResult();
                    if (onLive.Project is null)
                    {
                        if (!quiet)
                        {
                            OooLog.Line(
                                $"OOO: vault not on live Core ({liveEp}) - trying anchor Core {anchorEp} to keep History.");
                        }
                        plugin.ResetClient(anchorEp);
                        if (useHostedEsi && esiSession?.CoreToken is not null)
                            plugin.Client.SetBearerToken(esiSession.CoreToken);
                    }
                }
            }

            EsiPlatformClient.VaultLinkResponse? earlyLink = null;
            // Hosted Core v2 tokens only allow tl_main writes for vaults in mist grants.
            // Link + remint BEFORE bootstrap / genesis so a brand-new vault is not 403 Forbidden.
            if (useHostedEsi)
            {
                var earlyTitle = !string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
                    ? session.VaultDisplayTitle!.Trim()
                    : VaultTitleFromDocument(doc);
                earlyLink = EsiPlatformClient.LinkVaultAsync(projectId, earlyTitle)
                    .GetAwaiter().GetResult();
                if (earlyLink != null && !string.IsNullOrWhiteSpace(earlyLink.EsiProjectId))
                {
                    session.EsiProjectId = earlyLink.EsiProjectId;
                    session.EsiProjectUrl = earlyLink.EsiProjectUrl;
                }

                var tokenReady = false;
                if (!string.IsNullOrWhiteSpace(earlyLink?.CoreToken))
                {
                    plugin.Client.SetBearerToken(earlyLink.CoreToken);
                    tokenReady = true;
                }
                else
                {
                    var remint = EsiPlatformClient.EnsureConnectAllowedAsync(forceFresh: true)
                        .GetAwaiter().GetResult();
                    if (remint.Ok && !string.IsNullOrWhiteSpace(remint.CoreToken))
                    {
                        plugin.Client.SetBearerToken(remint.CoreToken);
                        esiSession = remint.Session ?? esiSession;
                        tokenReady = true;
                    }
                }

                // Fresh vault OR pending Ooo join (Microhome etc.): Core v2 needs owner grant
                // before genesis POST /records. Do not soft-continue into 403 Forbidden.
                var needsOwnerGrant = createdFreshVault || joinedPendingOooVault;

                if (needsOwnerGrant && earlyLink is null)
                {
                    var hint = EsiPlatformClient.LastLinkFailure;
                    throw new InvalidOperationException(
                        DoodCopy.ConnectLinkFailed
                        + (string.IsNullOrWhiteSpace(hint) ? "" : $" ({hint})"));
                }

                if (needsOwnerGrant && !tokenReady)
                {
                    throw new InvalidOperationException(
                        "OOO Core token did not refresh after linking this vault. "
                        + "Retry Connect (dc) once. If it persists, re-download Doud from /dood.");
                }
            }

            // NewSheet / vault switch: owners stay on main. Contributors stay on their branch.
            // Knife child keeps its timeline.
            var knifeChild = !string.IsNullOrWhiteSpace(session.KnifeFromHostPath)
                && !bindAsNewSheet
                && !switchingAway;
            OfflineRecordSubmit.ReturnSoloToWriteTimeline(session, "ooo_connect");
            EsiPlatformClient.LinkedVaultPayload? linkedPick = null;
            if (esiSession?.LinkedVaults is { Length: > 0 })
            {
                foreach (var v in esiSession.LinkedVaults)
                {
                    if (string.Equals(v.VaultId, projectId, StringComparison.Ordinal))
                    {
                        linkedPick = v;
                        break;
                    }
                }
            }
            var membershipRole = earlyLink?.MembershipRole
                ?? linkedPick?.MembershipRole
                ?? MistVaultRoles.RoleForVault(projectId)
                ?? pathAnchor.MembershipRole;
            session.MembershipRole = membershipRole;
            if (!createdFreshVault
                && !joinedPendingOooVault
                && earlyLink is null
                && CollabBranch.IsForeignVaultFailure(EsiPlatformClient.LastLinkFailure))
            {
                throw new InvalidOperationException(DoodCopy.ConnectRevoked);
            }

            if (CollabBranch.IsReadOnly(membershipRole))
            {
                session.AccessPaused = true;
                session.AccessPausedReason = DoodCopy.ConnectViewOnly;
                if (!quiet) OooLog.Line("Doud: " + DoodCopy.ConnectViewOnly);
            }

            if (!knifeChild)
            {
                if (CollabBranch.ShouldWriteMain(membershipRole))
                {
                    if (bindAsNewSheet || switchingAway)
                        session.TimelineId = TimelineFamily.RootTimelineId;
                    else if (string.IsNullOrWhiteSpace(session.TimelineId)
                        || CollabBranch.IsPersonalTimeline(session.TimelineId))
                        session.TimelineId = TimelineFamily.RootTimelineId;
                }
                else if (CollabBranch.CanWrite(membershipRole))
                {
                    var existing = !string.IsNullOrWhiteSpace(pathAnchor.TimelineId)
                        ? pathAnchor.TimelineId
                        : !string.IsNullOrWhiteSpace(linkedPick?.TimelineId)
                            ? linkedPick.TimelineId
                            : session.TimelineId;
                    session.TimelineId = CollabBranch.ResolveWriteTimeline(
                        membershipRole,
                        esiSession?.UserId,
                        session.Actor,
                        existing);
                    BranchRegistry.Register(
                        projectId,
                        session.TimelineId,
                        TimelineFamily.RootTimelineId,
                        session.TimelineHead ?? session.SyncedRecordId ?? "genesis",
                        "collaborator reconnect",
                        CollabBranch.PersonalBranchName(session.Actor),
                        creationMode: "collab");
                    if (!quiet) OooLog.Line("Doud: " + DoodCopy.ConnectPersonalBranch);
                }
                else
                {
                    session.TimelineId = TimelineFamily.RootTimelineId;
                }
            }
            var writeTimeline = string.IsNullOrWhiteSpace(session.TimelineId)
                ? TimelineFamily.RootTimelineId
                : session.TimelineId;

            // Dual-laptop / Core wipe: if Esi still has this vault linked (Chronicle + tip CAD),
            // recreate the same Core shell so Connect (dc) / recover can rejoin History.
            var esiLinkedForVault = useHostedEsi
                && (!string.IsNullOrWhiteSpace(session.EsiProjectId)
                    || !string.IsNullOrWhiteSpace(
                        EsiPlatformClient.ResolveEsiProjectId(projectId)));

            EnsureGenesisAsync(
                    plugin.Client,
                    session,
                    projectId,
                    allowEmptyRecreate: explicitVaultPick || createdFreshVault || esiLinkedForVault,
                    recreateReason: esiLinkedForVault && !explicitVaultPick && !createdFreshVault
                        ? "esi_linked"
                        : null)
                .GetAwaiter().GetResult();

            // Merged history is for display/recovery. Write tip must be a Core record id.
            // RecoverHistory prefers local SelfLearn heads; using those as predecessors → 409.
            HistoryResponse coreHistory;
            try
            {
                coreHistory = plugin.Client
                    .GetHistoryAsync(projectId, writeTimeline)
                    .GetAwaiter().GetResult();
            }
            catch
            {
                coreHistory = new HistoryResponse
                {
                    TimelineHead = session.TimelineHead,
                    Entries = Array.Empty<HistoryEntry>(),
                };
            }

            HistoryResponse history;
            try
            {
                history = RecoverHistory.LoadMerged(plugin.Client, projectId, writeTimeline);
            }
            catch
            {
                history = coreHistory;
            }

            var writeTip = !string.IsNullOrWhiteSpace(coreHistory.TimelineHead)
                ? coreHistory.TimelineHead
                : session.TimelineHead;
            if (!string.IsNullOrWhiteSpace(writeTip))
                writeTip = IdRemapStore.ResolveRecord(projectId, writeTip!);
            if (!string.IsNullOrWhiteSpace(writeTip)
                && writeTip!.StartsWith("rec_local_", StringComparison.Ordinal))
            {
                writeTip = coreHistory.TimelineHead ?? session.TimelineHead;
            }

            session.TimelineHead = writeTip;
            session.GenesisRecordId = coreHistory.Entries.Length > 0
                ? coreHistory.Entries[0].RecordId
                : session.TimelineHead;

            // Drop a saved sync pointer Core no longer has (wrong Core / wipe) so baselines use tip.
            var synced = LoadSyncedRecordId(doc, session);
            if (!string.IsNullOrWhiteSpace(synced)
                && !CoreRecordKnown(coreHistory, synced!)
                && !string.Equals(synced, writeTip, StringComparison.Ordinal))
            {
                session.SyncedRecordId = null;
                synced = null;
            }

            // Sheet identity before History UI refresh: NewSheet must not inherit former Seals.
            EchoSheetScope.ApplyToSession(
                session,
                doc,
                bindAsNewSheet: bindAsNewSheet || createdFreshVault,
                vaultTimelineHeadAtBind: writeTip);

            if (useHostedEsi
                && !string.IsNullOrWhiteSpace(session.EsiProjectId)
                && (bindAsNewSheet || createdFreshVault || !hadSidecarAtConnect))
            {
                var sheetKey = EchoSheetScope.ResolveSheetId(doc, session);
                if (string.IsNullOrWhiteSpace(doc.Path)
                    || (!string.IsNullOrWhiteSpace(sheetKey)
                        && sheetKey.StartsWith(EchoSheetScope.UnsavedPrefix, StringComparison.Ordinal)))
                {
                    if (!quiet) OooLog.Line("Doud: " + DoodCopy.ConnectSaveFirst);
                }
                else if (!string.IsNullOrWhiteSpace(sheetKey))
                {
                    var registered = EsiPlatformClient.RegisterVaultSheetAsync(
                        session.EsiProjectId!,
                        sheetKey).GetAwaiter().GetResult();
                    if (!registered)
                        throw new InvalidOperationException(DoodCopy.ConnectSheetFailed);
                }
            }

            if (bindAsNewSheet && !quiet)
            {
                // Quiet by default (LAW: no backend chatter while designing). Status lives in History panel.
                OooLog.Debug(
                    $"OOO: NewSheet bound under vault {BranchService.ShortVaultId(projectId)} "
                    + $"(sheet {session.EchoSheetId}) on main. History starts clean for this sheet "
                    + "(not a branch).");
            }
            CaptureService.BaselineObjectsAsync(
                    doc,
                    session,
                    plugin.Client,
                    session.GenesisRecordId,
                    syncedRecordId: synced)
                .GetAwaiter().GetResult();

            var baselineRecord = synced
                                 ?? session.GenesisRecordId
                                 ?? session.TimelineHead;
            if (!string.IsNullOrEmpty(baselineRecord))
            {
                session.ClearAppearanceBaselines();
                MaterialCaptureService.SeedBaselinesFromRecord(
                    session, plugin.Client, projectId, writeTimeline, baselineRecord);
            }

            HistoryIndexService.RebuildFirstSeenRecords(session, plugin.Client, history);

            // Fresh vaults have nothing to repair; never fail Connect if repair races the tip.
            if (!createdFreshVault
                && !string.IsNullOrEmpty(session.GenesisRecordId)
                && !string.IsNullOrEmpty(session.TimelineHead)
                && coreHistory.Entries.Length > 1)
            {
                try
                {
                    var repairedHead = TimelineRepair.SyncMissingCreatesToCore(
                        doc, session, plugin.Client,
                        baselineRecord!, session.TimelineHead!);
                    if (repairedHead is not null)
                    {
                        session.TimelineHead = repairedHead;
                        coreHistory = plugin.Client
                            .GetHistoryAsync(projectId, writeTimeline)
                            .GetAwaiter().GetResult();
                        history = coreHistory;
                        HistoryIndexService.RebuildFirstSeenRecords(session, plugin.Client, history);
                    }
                }
                catch (Exception repairEx)
                {
                    if (!quiet)
                    {
                        OooLog.Line(
                            $"OOO: baseline object repair skipped ({repairEx.Message}). Connected anyway.");
                    }
                }
            }

            var unsaved = HistoryIndexService.CountRecordsAfter(session.SyncedRecordId, history);

            string? esiProjectUrl = Environment.GetEnvironmentVariable("ESI_PROJECT_URL");
            string? esiProjectId = null;
            if (useHostedEsi)
            {
                var linkTitle = !string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
                    ? session.VaultDisplayTitle!.Trim()
                    : VaultTitleFromDocument(doc);
                var link = EsiPlatformClient.LinkVaultAsync(projectId, linkTitle).GetAwaiter().GetResult();
                if (link != null && !string.IsNullOrWhiteSpace(link.EsiProjectUrl))
                {
                    esiProjectUrl = link.EsiProjectUrl;
                    esiProjectId = link.EsiProjectId;
                    session.EsiProjectId = esiProjectId;
                    session.EsiProjectUrl = esiProjectUrl;
                    if (!quiet)
                        OooLog.Info(
                            $"Doud: on Esi as \"{linkTitle}\" → {esiProjectUrl}");
                }
                else if (!string.IsNullOrWhiteSpace(projectId))
                {
                    esiProjectId = EsiPlatformClient.ResolveEsiProjectId(projectId, session.EsiProjectId);
                    esiProjectUrl = EsiPlatformClient.ResolveEsiProjectUrl(projectId, session.EsiProjectUrl);
                    if (!string.IsNullOrWhiteSpace(esiProjectId))
                    {
                        session.EsiProjectId = esiProjectId;
                        session.EsiProjectUrl = esiProjectUrl;
                    }
                }
            }
            else if (!string.IsNullOrWhiteSpace(esiProjectUrl))
            {
                session.EsiProjectId = EsiPlatformClient.EsiProjectIdFromUrl(esiProjectUrl);
                session.EsiProjectUrl = esiProjectUrl;
            }

            if (useHostedEsi)
            {
                esiProjectId = EsiPlatformClient.ResolveEsiProjectId(
                    projectId,
                    esiProjectId ?? session.EsiProjectId);
                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    // Soft "Connected" with no Esi link is the persistent Dood lie —
                    // remint once more, then fail Connect so the panel cannot claim success.
                    var remint = EsiPlatformClient.EnsureConnectAllowedAsync(forceFresh: true)
                        .GetAwaiter().GetResult();
                    if (remint.Ok && !string.IsNullOrWhiteSpace(remint.CoreToken))
                        plugin.Client.SetBearerToken(remint.CoreToken);
                    var retryTitle = !IsPlaceholderVaultTitle(session.VaultDisplayTitle)
                        ? session.VaultDisplayTitle!.Trim()
                        : (FolderNameForVault(doc.Path) ?? VaultTitleFromDocument(doc));
                    var retryLink = EsiPlatformClient.LinkVaultAsync(projectId, retryTitle)
                        .GetAwaiter().GetResult();
                    if (retryLink != null && !string.IsNullOrWhiteSpace(retryLink.EsiProjectId))
                    {
                        esiProjectId = retryLink.EsiProjectId;
                        esiProjectUrl = retryLink.EsiProjectUrl ?? esiProjectUrl;
                        session.EsiProjectId = esiProjectId;
                        session.EsiProjectUrl = esiProjectUrl;
                        if (!quiet && !string.IsNullOrWhiteSpace(esiProjectUrl))
                            OooLog.Info(
                                $"Doud: on Esi as \"{retryTitle}\" → {esiProjectUrl}");
                    }
                }

                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    var hint = EsiPlatformClient.LastLinkFailure;
                    throw new InvalidOperationException(
                        DoodCopy.ConnectLinkFailed
                        + (string.IsNullOrWhiteSpace(hint) ? "" : $" ({hint})"));
                }

                {
                    session.EsiProjectId = esiProjectId;
                    if (string.IsNullOrWhiteSpace(session.EsiProjectUrl))
                        session.EsiProjectUrl = EsiPlatformClient.ResolveEsiProjectUrl(projectId);

                    // Only push an intentional vault display title. Never stomp Desk/web names
                    // with the open .3dm filename stem (vault naming was finicky because of this).
                    // Never push placeholder "Vault" / "Untitled vault" to Esi.
                    if (!string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
                        && !IsPlaceholderVaultTitle(session.VaultDisplayTitle))
                    {
                        EsiPlatformClient.SyncVaultTitleFireAndForget(
                            projectId, session.VaultDisplayTitle!.Trim());
                    }
                    else
                    {
                        TryLearnVaultTitleFromFolder(session, doc, syncEsi: true);
                    }
                    var docTitle = !IsPlaceholderVaultTitle(session.VaultDisplayTitle)
                        ? session.VaultDisplayTitle!.Trim()
                        : (FolderNameForVault(doc.Path) ?? VaultTitleFromDocument(doc));

                    var branchLabel = BranchService.ChronicleBranchLabel(projectId, session.TimelineId);
                    EsiPlatformClient.SyncChronicleHistoryFireAndForget(
                        esiProjectId,
                        docTitle,
                        history.Entries,
                        branchLabel);

                    if (!string.IsNullOrWhiteSpace(session.TimelineHead))
                    {
                        var headEntry = history.Entries.Length > 0
                            ? history.Entries[history.Entries.Length - 1]
                            : null;
                        var headLabel = headEntry?.Label ?? "Connected";
                        ViewportIdleService.ScheduleAfterFlush(
                            doc.RuntimeSerialNumber,
                            session.ProjectId!,
                            session.TimelineHead,
                            headLabel);
                        if (!string.IsNullOrWhiteSpace(esiProjectId))
                        {
                            ViewportIdleService.ScheduleAfterFlush(
                                doc.RuntimeSerialNumber,
                                session.ProjectId!,
                                $"genesis-{esiProjectId}",
                                "Project genesis");
                        }

                        // Always mirror tip CAD: saved sheet = disk read; Untitled = Idle Write3dm.
                        var tipPath = ExistingSheetPath(doc.Path, session.ConnectedDocumentPath);
                        TipCadUploadService.UploadTipCadFireAndForget(
                            session,
                            doc,
                            session.SyncedRecordId ?? session.TimelineHead,
                            VaultTitleFromDocument(doc),
                            preferSavedSheetPath: tipPath);
                    }

                    OooLog.Debug($"OOO: viewport + title sync -> {esiProjectId}");
                }
            }

            WriteVaultAnchor(doc, plugin.Client, projectId, session, quiet, preserveSavedSync: true, esiProjectUrl);
            EnsureVaultHomeOnConnect(doc, session, plugin.Client, quiet);
            TryLearnVaultTitleFromFolder(session, doc, syncEsi: true);
            VaultReachability.MarkReachableOk(projectId);
            DocumentSession.ClearAccessPause();
            if (!quiet)
            {
                var title = !IsPlaceholderVaultTitle(session.VaultDisplayTitle)
                    ? session.VaultDisplayTitle!.Trim()
                    : BranchService.ShortVaultId(projectId);
                var host = EsiPlatformClient.ActiveProfileId
                    ?? EsiPlatformClient.AppUrl
                    ?? "Esi";
                OooLog.Info(
                    $"Doud: connected \"{title}\" ({BranchService.ShortVaultId(projectId)}) on {host}.");
                if (!string.IsNullOrWhiteSpace(session.EsiProjectUrl))
                    OooLog.Info($"Doud: open on web → {session.EsiProjectUrl}");
                else if (useHostedEsi)
                    OooLog.Info(
                        "Doud: Seals push to Esi via OOO — refresh Time Machine if the vault chip is missing.");
                OooLog.Debug(
                    $"OOO connected detail: {projectId} head={history.TimelineHead}"
                    + (string.IsNullOrEmpty(session.SyncedRecordId)
                        ? ""
                        : $" synced={session.SyncedRecordId} unsaved={unsaved}"));
            }

            session.ConnectedDocumentPath = doc.Path;
            OfflineGapGuards.WarnIfCloudSyncedPath(doc);
            OfflineGapGuards.OfferAppDataRecoveryHint(session, history.Entries.Length);
            OfflineGapGuards.AlertCorruptOrDiskIfNeeded();

            // Ambient Mist: skip on brand-new empty vaults (nothing to join yet).
            if (!createdFreshVault)
            {
                try
                {
                    MistCollabService.TryEnterCanvasQuiet(plugin.Client, session, doc);
                }
                catch
                {
                    // ignore
                }
            }

            // Stamp the file's own traceable identity (only on explicit connect, to avoid surprise
            // dirty flags). bound_path records which file this id belongs to, so a later Save-As/copy
            // can be detected and isolated. From the next save on, the identity travels with the .3dm.
            var endpoint = plugin.Client.BaseAddress.ToString().TrimEnd('/');
            if (!quiet)
                OooDocumentIdentity.Stamp(doc, projectId, endpoint, doc.Path);

            // Recovery journal: remember this session so a future Untitled/crashed file can find it.
            // Read prior row first so crash soft-seal can see ClosedCleanly before we rewrite.
            var priorJournal = SessionJournal.ReadRecent(50).FirstOrDefault(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal));

            SessionJournal.Record(new SessionJournal.Entry
            {
                ProjectId = projectId,
                Endpoint = endpoint,
                DocName = string.IsNullOrWhiteSpace(doc.Name) ? "(unsaved)" : doc.Name,
                DocPath = doc.Path,
                DocUid = OooDocumentIdentity.GetDocUid(doc),
                TimelineHead = session.TimelineHead,
                RecordCount = history.Entries.Length,
                ClosedCleanly = false,
                AutoSealedRecordId = priorJournal?.AutoSealedRecordId,
            });

            // Crash "Recovered · …" soft-seal is for unclean reconnect on the SAME sheet.
            // NewSheet on an existing vault must start clean - never pin Recovered onto unsaved:….
            if (!createdFreshVault && !bindAsNewSheet && !session.IsNewSheetBind)
                SoftSealService.TryAutoSealUncleanTip(session, priorJournal, doc);
            CaptureJournalFlushService.RequestFlush("ooo_connect");
            EsiOutboxFlushService.RequestFlush("ooo_connect");
            TipCadUploadService.FlushOutboxFireAndForget(session);
            // Recover pre-1.8.43 local Seals/moments that never reached tryesi Chronicle.
            EsiLocalChronicleBackfill.PushAfterConnectFireAndForget(session, history.Entries);
            CoreSyncService.RequestSync("ooo_connect");
            HistoryPanelHost.RefreshAll();
            PendingVaultCheckout.ClearIfMatches(projectId);
            return Result.Success;
        }
        catch (Exception ex)
        {
            OfflineGapGuards.ReleaseInstanceLock();
            if (switchingAway && !string.IsNullOrWhiteSpace(priorProjectId))
            {
                // Keep the sheet on the vault that was working; do not leave ProjectId null.
                session.ProjectId = priorProjectId;
                session.ConnectedDocumentPath = priorConnectedPath;
                session.TimelineHead = priorHead;
                session.TimelineId = string.IsNullOrWhiteSpace(priorTimeline) ? "tl_main" : priorTimeline!;
                session.EsiProjectId = priorEsi;
                session.EsiProjectUrl = priorEsiUrl;
                session.VaultDisplayTitle = priorTitle;
                session.EchoSheetId = priorSheetId;
                session.EchoSheetPath = priorSheetPath;
                session.IsNewSheetBind = priorNewSheet;
                session.SheetHistoryExclusiveAfter = priorSheetExclusive;
                OfflineGapGuards.TryAcquireInstanceLock(priorProjectId!, doc.Path);
                if (!quiet)
                {
                    OooLog.Line($"OOO connect failed: {ex.Message}");
                    OooLog.Line(
                        $"OOO: still on vault {BranchService.ShortVaultId(priorProjectId)} "
                        + "(switch cancelled). Pick another vault or Connect (dc).");
                }
            }
            else
            {
                session.ProjectId = null;
                session.ConnectedDocumentPath = null;
                session.EchoSheetId = null;
                session.EchoSheetPath = null;
                session.IsNewSheetBind = false;
                session.SheetHistoryExclusiveAfter = null;
                session.TimelineHead = null;
                if (!quiet) OooLog.Line($"OOO connect failed: {ex.Message}");
            }
            return Result.Failure;
        }
    }

    /// <summary>
    /// True if the .3dm's embedded OOO identity legitimately belongs to THIS file. It does not when the
    /// file is a Save-As/copy of another OOO .3dm — detected when the embedded <c>bound_path</c> differs
    /// from the current path AND the original file still exists on disk. A move/rename of the original
    /// (bound_path no longer present) keeps the identity. <paramref name="staleSourcePath"/> reports the
    /// original file when the identity does not apply.
    /// </summary>
    private static bool EmbeddedIdentityAppliesHere(RhinoDoc doc, out string? staleSourcePath)
    {
        staleSourcePath = null;
        var boundPath = OooDocumentIdentity.GetBoundPath(doc);
        if (string.IsNullOrWhiteSpace(boundPath)) return true;          // legacy stamp without a bound path
        if (string.IsNullOrWhiteSpace(doc.Path)) return true;           // unsaved (Untitled) — keep identity
        if (VaultAnchor.HostPathsEqual(boundPath, doc.Path)) return true; // same file

        // bound_path differs from this file's path.
        if (File.Exists(boundPath))
        {
            staleSourcePath = boundPath;   // the original still exists → this is a copy/Save-As
            return false;
        }

        return true; // original is gone → treat as a moved/renamed original, keep the identity
    }

    /// <summary>
    /// Save-As fork: the in-memory document (carrying another file's OOO identity) was just written to a
    /// NEW path. Branch a fresh project so the new file owns its history and the source project is never
    /// touched. Reuses the standard connect path to bootstrap + baseline the current geometry, write the
    /// per-file anchor, and stamp the new file's embedded identity.
    /// </summary>
    internal static void ForkForSaveAs(RhinoDoc doc, OooHttpClient client, DocumentSession session, string sourcePath)
    {
        var sourceProject = session.ProjectId;
        var newProjectId = "proj_" + Guid.NewGuid().ToString("N");

        OooLog.Line(
            $"OOO: Save-As detected ({Path.GetFileName(sourcePath)} → {(string.IsNullOrWhiteSpace(doc.Name) ? doc.Path : doc.Name)}). "
            + $"Forking new project {newProjectId} so this file keeps its own history "
            + $"(source {sourceProject} untouched).");

        // This is now a distinct document — give it a fresh per-document uid.
        OooDocumentIdentity.ResetDocUid(doc);

        var result = Connect(doc, projectIdOverride: newProjectId, projectNameForCreate: doc.Name, quiet: false);
        OooLog.Line(result == Result.Success
            ? $"OOO: fork complete → {doc.Name} now records to {newProjectId}. "
              + "Save once more to embed this file's identity (isolation already holds via its anchor)."
            : "OOO: Save-As fork did not complete — see messages above.");
    }

    public static void TryAutoConnectOnOpen(RhinoDoc doc)
    {
        if (!OooRhinoFeature.AutoConnectOnOpen) return;
        if (string.IsNullOrWhiteSpace(doc.Path)) return;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (!string.IsNullOrEmpty(session.ProjectId)) return;

        var hasAnchor = VaultAnchor.TryLoad(doc.Path, out _);
        var hasEmbedded = OooDocumentIdentity.TryGetVaultId(doc, out _);
        if (!hasAnchor && !hasEmbedded) return;

        var result = Connect(doc, quiet: true);
        if (result == Result.Success)
        {
            OooLog.Line(
                $"OOO: reconnected on open — {BranchService.ShortVaultId(session.ProjectId)}, "
                + $"{(string.IsNullOrEmpty(session.TimelineHead) ? "no head" : BranchService.ShortRecordId(session.TimelineHead))} "
                + (string.IsNullOrEmpty(session.SyncedRecordId)
                    ? "(unsaved since last sync)"
                    : $"(saved ↔ {BranchService.ShortRecordId(session.SyncedRecordId)})"));
        }
    }

    /// <summary>
    /// Eager folder bind on Connect (saved path only). Second sheets in the same folder read
    /// vault.json on the next open without waiting for Save.
    /// </summary>
    private static void EnsureVaultHomeOnConnect(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        bool quiet)
    {
        if (string.IsNullOrWhiteSpace(doc.Path) || string.IsNullOrWhiteSpace(session.ProjectId))
            return;
        var dir = Path.GetDirectoryName(doc.Path);
        if (string.IsNullOrEmpty(dir)) return;

        try
        {
            var endpoint = client.BaseAddress.ToString().TrimEnd('/');
            var result = VaultHome.EnsureForFolder(
                dir,
                session.ProjectId!,
                endpoint,
                session.EsiProjectUrl
                    ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                session.VaultDisplayTitle);
            if (!quiet && result == VaultHome.EnsureResult.Created)
            {
                OooLog.Line(
                    $"Doud: local vault home → {Path.Combine(dir, LocalVaultLayout.TvDirName, LocalVaultLayout.VaultJsonFileName)}");
            }

            var gos = GosBind.EnsureForFolder(
                dir,
                session.ProjectId!,
                oooEndpoint: endpoint,
                webOrigin: null);
            if (!quiet && gos == GosBind.EnsureResult.Created)
            {
                OooLog.Line(
                    $"OOO: GOS bind created → {Path.Combine(dir, LocalVaultLayout.GosDirName, LocalVaultLayout.GosConfigFileName)}");
            }
        }
        catch (Exception ex)
        {
            if (!quiet)
                OooLog.Debug($"OOO: vault home write skipped ({ex.Message})");
        }
    }

    private static void WriteVaultAnchor(
        RhinoDoc doc,
        OooHttpClient client,
        string projectId,
        DocumentSession session,
        bool quiet,
        bool preserveSavedSync = false,
        string? esiProjectUrlOverride = null)
    {
        if (string.IsNullOrWhiteSpace(doc.Path))
        {
            if (!quiet)
            {
                OooLog.Line(
                    "OOO: save the .3dm to write a per-file vault anchor (.tv/<filename>.json).");
            }
            return;
        }

        VaultAnchor.TryLoad(doc.Path, out var existingAnchor);

        var anchor = new VaultAnchor
        {
            VaultId = projectId,
            OooEndpoint = client.BaseAddress.ToString().TrimEnd('/'),
            Protocol = VaultAnchor.DefaultProtocol,
            EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
                ?? VaultAnchor.DefaultEngineProfileId,
            EsiProjectUrl = esiProjectUrlOverride
                ?? Environment.GetEnvironmentVariable("ESI_PROJECT_URL"),
            EsiProjectId = session.EsiProjectId ?? existingAnchor.EsiProjectId,
            MembershipRole = session.MembershipRole
                ?? MistVaultRoles.RoleForVault(projectId)
                ?? existingAnchor.MembershipRole,
            WorkingBranch = TimelineFamily.IsRoot(session.TimelineId)
                ? "main"
                : CollabBranch.IsPersonalTimeline(session.TimelineId)
                    ? CollabBranch.PersonalBranchName(session.Actor)
                    : BranchService.ChronicleBranchLabel(projectId, session.TimelineId),
            ActorHandle = session.Actor,
            SheetKey = EchoSheetScope.ResolveSheetId(doc, session),
            HostPath = doc.Path,
            LastSyncedRecordId = preserveSavedSync
                && !string.IsNullOrEmpty(existingAnchor.LastSyncedRecordId)
                ? existingAnchor.LastSyncedRecordId
                : session.SyncedRecordId,
            TimelineId = string.IsNullOrWhiteSpace(session.TimelineId)
                ? existingAnchor.TimelineId
                : session.TimelineId,
            KnifeFromHostPath = session.KnifeFromHostPath ?? existingAnchor.KnifeFromHostPath,
            KnifeFromRecordId = session.KnifeFromRecordId ?? existingAnchor.KnifeFromRecordId,
        };

        try
        {
            anchor.Save(doc.Path);
            if (!quiet)
            {
                var path = VaultAnchor.ConfigPathForDocument(doc.Path);
                OooLog.Line($"OOO: vault anchor written → {path}");
            }
        }
        catch (Exception ex)
        {
            if (!quiet) OooLog.Line($"OOO: could not write vault anchor: {ex.Message}");
        }
    }

    internal static async Task EnsureGenesisAsync(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        bool allowEmptyRecreate = false,
        string? recreateReason = null)
    {
        var lookup = await client.TryGetProjectAsync(projectId).ConfigureAwait(false);
        GetProjectResponse project;

        if (lookup.Project is not null)
        {
            project = lookup.Project;
        }
        else if (lookup.Unauthorized)
        {
            throw new InvalidOperationException(
                "OOO Core rejected auth for this vault - refresh tokens via Doud / keep Rhino online, "
                + "then reconnect. Refusing to create an empty project (that would hide past History).");
        }
        else if (!string.IsNullOrWhiteSpace(lookup.TransportError))
        {
            throw new InvalidOperationException(
                $"OOO could not reach Core ({lookup.TransportError}). "
                + "Refusing to create an empty vault — try again when the network/Core is up.");
        }
        else if (lookup.NotFound)
        {
            // Env wipe OR explicit Vault dropdown / OooVaults pick / Esi-linked dual-laptop:
            // recreate same id shell. Never invent a *different* project id.
            var allowEmpty = allowEmptyRecreate
                || string.Equals(
                    Environment.GetEnvironmentVariable("OOO_ALLOW_EMPTY_RECREATE"),
                    "1",
                    StringComparison.Ordinal);
            if (!allowEmpty)
            {
                throw new InvalidOperationException(
                    $"OOO vault '{projectId}' was not found on {client.BaseAddress.ToString().TrimEnd('/')}. "
                    + "Refusing to start an empty timeline (that looks like lost History). "
                    + "Confirm this PC points at the same Core as when you recorded "
                    + "(tryesi.com → ooo-esi-main vs staging → ooo-esi-test), "
                    + "pick the vault again from the Vault dropdown to recreate an empty shell, "
                    + "or set OOO_ALLOW_EMPTY_RECREATE=1 once if Core disk was intentionally wiped.");
            }

            if (string.Equals(recreateReason, "esi_linked", StringComparison.Ordinal))
            {
                OooLog.Line(
                    $"OOO: rejoining Chronicle vault {BranchService.ShortVaultId(projectId)} - "
                    + "Core shell missing, recreating same id so History can sync on this PC.");
            }
            else
            {
                OooLog.Line(
                    allowEmptyRecreate
                        ? $"OOO: vault {BranchService.ShortVaultId(projectId)} missing on Core - "
                          + "recreating empty shell for this Vault pick (same id)."
                        : $"OOO: vault {projectId} missing on Core - OOO_ALLOW_EMPTY_RECREATE=1, creating empty shell.");
            }
            var created = await client.CreateProjectAsync("rhino-session", projectId).ConfigureAwait(false);
            if (!string.Equals(created.ProjectId, projectId, StringComparison.Ordinal))
            {
                throw new InvalidOperationException(
                    $"OOO Core returned a different project id ({created.ProjectId}) than the file's vault "
                    + $"({projectId}). Aborting to preserve History identity.");
            }

            project = await client.GetProjectAsync(projectId).ConfigureAwait(false);
        }
        else
        {
            throw new InvalidOperationException(
                $"OOO could not load vault {projectId} (HTTP {(int?)lookup.StatusCode}). "
                + "Refusing to create a replacement project.");
        }

        var head = project.Timelines
            .FirstOrDefault(t => string.Equals(t.Id, TimelineFamily.RootTimelineId, StringComparison.Ordinal))
            ?.Head
            ?? project.Timelines.FirstOrDefault()?.Head;
        if (!string.IsNullOrEmpty(head))
        {
            session.TimelineHead = head;
            return;
        }

        var bootstrapId = RecordBuilder.MintRecordId();
        var bootstrap = RecordBuilder.Bootstrap(projectId, bootstrapId);
        try
        {
            var resp = await client.SubmitRecordAsync(projectId, bootstrap).ConfigureAwait(false);
            session.TimelineHead = resp.TimelineHead;
        }
        catch (HttpRequestException ex)
            when (ex.Message.IndexOf("409", StringComparison.Ordinal) >= 0
                  || ex.Message.IndexOf("Conflict", StringComparison.OrdinalIgnoreCase) >= 0)
        {
            // Race: another client (or prior Connect) already wrote genesis. Re-read tip.
            var refreshed = await client.GetProjectAsync(projectId).ConfigureAwait(false);
            var racedHead = refreshed.Timelines
                .FirstOrDefault(t => string.Equals(t.Id, TimelineFamily.RootTimelineId, StringComparison.Ordinal))
                ?.Head
                ?? refreshed.Timelines.FirstOrDefault()?.Head;
            if (string.IsNullOrEmpty(racedHead))
                throw;
            session.TimelineHead = racedHead;
            OooLog.Line(
                $"OOO: genesis already on Core for {BranchService.ShortVaultId(projectId)} "
                + $"(reused tip {BranchService.ShortRecordId(racedHead)}).");
        }
    }

    private static bool CoreRecordKnown(HistoryResponse coreHistory, string recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (string.Equals(coreHistory.TimelineHead, recordId, StringComparison.Ordinal))
            return true;
        foreach (var e in coreHistory.Entries)
        {
            if (string.Equals(e.RecordId, recordId, StringComparison.Ordinal))
                return true;
        }

        return false;
    }

    private static string? LoadSyncedRecordId(RhinoDoc doc, DocumentSession session)
    {
        if (!string.IsNullOrEmpty(session.SyncedRecordId))
            return session.SyncedRecordId;

        if (!string.IsNullOrWhiteSpace(doc.Path) && VaultAnchor.TryLoad(doc.Path, out var anchor))
        {
            session.SyncedRecordId = anchor.LastSyncedRecordId;
            return anchor.LastSyncedRecordId;
        }

        return null;
    }

    internal static string VaultTitleFromDocument(RhinoDoc doc)
    {
        var name = doc.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name)) return "Untitled vault";
        if (name.Equals("Rhino vault", StringComparison.OrdinalIgnoreCase)
            || name.Equals("rhino-session", StringComparison.OrdinalIgnoreCase))
            return "Untitled vault";
        if (name.EndsWith(".3dm", StringComparison.OrdinalIgnoreCase) && name.Length > 4)
            name = name.Substring(0, name.Length - 4).Trim();
        return string.IsNullOrWhiteSpace(name) ? "Untitled vault" : name;
    }

    /// <summary>
    /// Placeholder titles we must not treat as real vault identity
    /// (minted when Connect had no folder name yet).
    /// </summary>
    internal static bool IsPlaceholderVaultTitle(string? title)
    {
        if (string.IsNullOrWhiteSpace(title)) return true;
        var t = title.Trim();
        return t.Equals("Vault", StringComparison.OrdinalIgnoreCase)
            || t.Equals("Untitled vault", StringComparison.OrdinalIgnoreCase)
            || t.Equals("This vault", StringComparison.OrdinalIgnoreCase)
            || t.Equals("Pending vault", StringComparison.OrdinalIgnoreCase)
            || t.Equals("rhino-session", StringComparison.OrdinalIgnoreCase)
            || t.Equals("Rhino vault", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Folder name beside a saved .3dm when that folder is a real project checkout
    /// (not Desktop / Documents / Downloads root).
    /// </summary>
    internal static string? FolderNameForVault(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        try
        {
            var dir = Path.GetDirectoryName(Path.GetFullPath(documentPath));
            if (string.IsNullOrEmpty(dir) || LocalVaultLayout.IsLooseUserFolder(dir))
                return null;
            var folderName = Path.GetFileName(
                dir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
            if (string.IsNullOrWhiteSpace(folderName) || IsPlaceholderVaultTitle(folderName))
                return null;
            return LocalVaultLayout.SanitizeFolderName(folderName, fallback: "Vault");
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Name for a brand-new cloud vault. Prefer an explicit title or the project folder name;
    /// never default to the sheet (.3dm) filename (that is sheet identity, not vault identity).
    /// Unsaved / loose Desktop sheets get a unique Work… name — never bare "Vault".
    /// </summary>
    private static string ResolveFreshVaultName(RhinoDoc doc, string? projectNameForCreate)
    {
        if (!string.IsNullOrWhiteSpace(projectNameForCreate)
            && !IsPlaceholderVaultTitle(projectNameForCreate))
        {
            return LocalVaultLayout.SanitizeFolderName(
                projectNameForCreate.Trim(), fallback: "Work");
        }

        var fromFolder = FolderNameForVault(doc.Path);
        if (!string.IsNullOrWhiteSpace(fromFolder))
            return fromFolder!;

        // No meaningful folder yet → unique name (Echo checkout prepared after Core create).
        var stamp = DateTime.Now.ToString("MMM d Hmm");
        return LocalVaultLayout.SanitizeFolderName($"Work {stamp}", fallback: "Work");
    }

    /// <summary>
    /// After minting a fresh vault for an unsaved / loose sheet: create
    /// <c>Documents\Dood\&lt;Name&gt;</c>, write vault.json, and remember pending Save As.
    /// Seal / moments still sync without Save; the folder is local identity only.
    /// </summary>
    private static void PrepareFreshEchoCheckout(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        string vaultName,
        bool quiet)
    {
        if (IsPlaceholderVaultTitle(vaultName)) return;

        // Already saved into a real project folder — EnsureVaultHomeOnConnect handles it.
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            try
            {
                var dir = Path.GetDirectoryName(Path.GetFullPath(doc.Path));
                if (!LocalVaultLayout.IsLooseUserFolder(dir))
                    return;
            }
            catch
            {
                // treat as needing Dood checkout
            }
        }

        var root = LocalVaultLayout.ResolveLibraryRoot();
        try { Directory.CreateDirectory(root); }
        catch (Exception ex)
        {
            if (!quiet)
                OooLog.Line($"Doud: could not create library root ({ex.Message}).");
            return;
        }

        var folder = AllocateEchoVaultFolder(root, vaultName);
        try { Directory.CreateDirectory(folder); }
        catch (Exception ex)
        {
            if (!quiet)
                OooLog.Line($"Doud: could not create vault folder ({ex.Message}).");
            return;
        }

        var endpoint = client.BaseAddress.ToString().TrimEnd('/');
        VaultHome.EnsureForFolder(
            folder,
            projectId,
            endpoint,
            session.EsiProjectUrl ?? EsiPlatformClient.ResolveEsiProjectUrl(projectId),
            vaultName);
        PendingVaultCheckout.Set(
            projectId,
            folder,
            vaultName,
            endpoint,
            doc.RuntimeSerialNumber);

        if (!quiet)
        {
            OooLog.Line($"Doud: vault home ready → {folder}");
            OooLog.Line(
                $"Doud: Save As into that folder when you want a sheet file — "
                + "Seal and moments already sync without Save.");
        }
    }

    private static string AllocateEchoVaultFolder(string root, string name)
    {
        var candidate = Path.Combine(root, name);
        if (!Directory.Exists(candidate))
            return candidate;
        if (!VaultHome.TryLoadFolder(candidate, out _))
            return candidate;

        for (var i = 2; i < 1000; i++)
        {
            var next = Path.Combine(root, $"{name}-{i}");
            if (!Directory.Exists(next))
                return next;
            if (!VaultHome.TryLoadFolder(next, out _))
                return next;
        }

        return Path.Combine(root, name + "-" + Guid.NewGuid().ToString("N").Substring(0, 8));
    }

    /// <summary>
    /// When the session still shows a placeholder title, adopt the folder name (or vault.json
    /// label) and push that title to Esi. Called on Connect refresh and Save.
    /// </summary>
    internal static bool TryLearnVaultTitleFromFolder(DocumentSession session, RhinoDoc doc, bool syncEsi)
    {
        if (session is null || string.IsNullOrWhiteSpace(session.ProjectId))
            return false;
        if (!IsPlaceholderVaultTitle(session.VaultDisplayTitle)
            && !string.IsNullOrWhiteSpace(session.VaultDisplayTitle))
            return false;

        string? learned = null;
        if (PendingVaultCheckout.TryGet(out var pendingId, out var pendingFolder, out var pendingLabel, out _)
            && string.Equals(pendingId, session.ProjectId, StringComparison.Ordinal)
            && !IsPlaceholderVaultTitle(pendingLabel))
        {
            learned = pendingLabel!.Trim();
            if (string.IsNullOrWhiteSpace(doc.Path)
                && !string.IsNullOrWhiteSpace(pendingFolder))
            {
                // Keep nudging Save As into the prepared Echo folder.
                try
                {
                    var plugin = OooRhinoPlugin.Instance;
                    var endpoint = plugin.Client?.BaseAddress.ToString().TrimEnd('/') ?? "";
                    VaultHome.EnsureForFolder(
                        pendingFolder,
                        session.ProjectId!,
                        endpoint,
                        session.EsiProjectUrl
                            ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                        learned);
                }
                catch { /* ignore */ }
            }
        }

        if (string.IsNullOrWhiteSpace(learned)
            && VaultHome.TryLoadNearDocument(doc.Path, out var home)
            && string.Equals(home.VaultId, session.ProjectId, StringComparison.Ordinal)
            && !IsPlaceholderVaultTitle(home.Label))
        {
            learned = home.Label!.Trim();
        }
        learned ??= FolderNameForVault(doc.Path);

        // Still stuck on "Vault" with an unsaved sheet: mint Dood home + real title once.
        if ((string.IsNullOrWhiteSpace(learned) || IsPlaceholderVaultTitle(learned))
            && string.IsNullOrWhiteSpace(doc.Path)
            && OooRhinoPlugin.Instance.Client is { } client)
        {
            var stamp = DateTime.Now.ToString("MMM d Hmm");
            learned = LocalVaultLayout.SanitizeFolderName($"Work {stamp}", fallback: "Work");
            session.VaultDisplayTitle = learned;
            PrepareFreshEchoCheckout(doc, session, client, session.ProjectId!, learned, quiet: true);
            if (syncEsi && EsiPlatformClient.IsConfigured)
                EsiPlatformClient.SyncVaultTitleFireAndForget(session.ProjectId!, learned);
            OooLog.Line($"Doud: vault title -> \"{learned}\" (new Doud library folder)");
            return true;
        }

        if (string.IsNullOrWhiteSpace(learned) || IsPlaceholderVaultTitle(learned))
            return false;

        session.VaultDisplayTitle = learned;
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            try
            {
                var dir = Path.GetDirectoryName(doc.Path);
                if (!string.IsNullOrEmpty(dir))
                {
                    var plugin = OooRhinoPlugin.Instance;
                    var endpoint = plugin.Client?.BaseAddress.ToString().TrimEnd('/') ?? "";
                    VaultHome.EnsureForFolder(
                        dir,
                        session.ProjectId!,
                        endpoint,
                        session.EsiProjectUrl
                            ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                        learned);
                }
            }
            catch
            {
                // learn must not break Save / Connect
            }
        }

        if (syncEsi && EsiPlatformClient.IsConfigured)
            EsiPlatformClient.SyncVaultTitleFireAndForget(session.ProjectId!, learned);

        OooLog.Line($"Doud: vault title → \"{learned}\" (from folder)");
        return true;
    }

    private static string? ExistingSheetPath(params string?[] candidates)
    {
        foreach (var c in candidates)
        {
            var p = c?.Trim();
            if (string.IsNullOrWhiteSpace(p)) continue;
            try
            {
                if (System.IO.File.Exists(p)) return p;
            }
            catch
            {
                /* ignore */
            }
        }

        return null;
    }

}
