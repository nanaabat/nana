using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>MVP 1B/1C — rebuild spatial + appearance at a history record (time travel).</summary>
public static class LandService
{
    public static LandResult ApplySpatial(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string atRecordId,
        bool force = false,
        bool previewOnly = false)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return LandResult.Fail("Not connected - Connect (dc).");

        // Never rebuild mid-command (Rhino "Creating meshes…" freeze + geometry risk).
        if (session.CommandCaptureDepth > 0)
        {
            return LandResult.Fail(
                "Finish the active Rhino command before Land (OOO will not touch geometry mid-command).");
        }

        var vaultId = session.ProjectId!;
        var requestedId = atRecordId;
        atRecordId = IdRemapStore.ResolveRecord(vaultId, atRecordId);

        // Local journal tip: try flush once, then Land from local ground truth (Seal Law 3.6).
        // Never hard-block Seals/Moments Land while Core sync is behind.
        var localOnly = OfflineQueueStatus.IsLocalOnlyRecord(vaultId, atRecordId)
            || OfflineQueueStatus.IsLocalOnlyRecord(vaultId, requestedId);
        if (localOnly)
        {
            try
            {
                CaptureJournalFlushService.FlushAsync("land_before").GetAwaiter().GetResult();
            }
            catch
            {
                // Core may be down; local Land still required.
            }

            atRecordId = IdRemapStore.ResolveRecord(vaultId, requestedId);
            localOnly = OfflineQueueStatus.IsLocalOnlyRecord(vaultId, atRecordId)
                || OfflineQueueStatus.IsLocalOnlyRecord(vaultId, requestedId);

            if (localOnly)
            {
                if (!SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId)
                    && !SelfLearnService.HasRecoverableGeometry(vaultId, requestedId))
                {
                    // Only snapshot canvas for the live tip (never an older Seal row).
                    var isLiveTip = string.Equals(session.TimelineHead, requestedId, StringComparison.Ordinal)
                        || string.Equals(session.TimelineHead, atRecordId, StringComparison.Ordinal);
                    if (isLiveTip)
                        SelfLearnService.CaptureGroundTruth(doc, session, client, atRecordId);
                }

                if (!SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId)
                    && SelfLearnService.HasRecoverableGeometry(vaultId, requestedId))
                    atRecordId = requestedId;

                if (!SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId))
                {
                    EsiPlatformClient.EmitFireAndForget("offline.land_blocked_local_only", new Dictionary<string, object>
                    {
                        ["vault_id"] = vaultId,
                        ["record_id"] = requestedId ?? "",
                        ["resolved_id"] = atRecordId ?? "",
                    });
                    return LandResult.Fail(
                        "This moment is still local and has no geometry snapshot yet. "
                        + "Model once more (or wait a second), Seal again, then Land. "
                        + "Or click Retry sync if Core is up.");
                }

                OooLog.Info(
                    $"OOO Land: local-only {BranchService.ShortRecordId(atRecordId)} "
                    + "- rebuilding from this machine (Core sync pending).");
            }
        }

        // Local ground truth with pool bytes: Seal→Seal must not wait on Core RTT.
        // (Same geometry Law 3.6 would rebuild; skip EnsurePool + PullConfiguration + history merge.)
        var localRecover =
            SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId)
            || SelfLearnService.HasRecoverableGeometry(vaultId, requestedId);
        if (localRecover
            && !SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId)
            && SelfLearnService.HasRecoverableGeometry(vaultId, requestedId))
        {
            atRecordId = requestedId;
        }

        // Machine B / pending_blobs: every content_hash on this record must be on Core (or uploadable).
        // Skip when landing from local ground truth only (journal not flushed yet) OR full local recover.
        if (!localOnly
            && !localRecover
            && !OfflineGapGuards.EnsurePoolCompleteForLandAsync(client, vaultId, atRecordId)
                .GetAwaiter().GetResult())
        {
            // Prefer local recover over hard fail when this machine has the tip.
            if (SelfLearnService.HasRecoverableGeometry(vaultId, atRecordId))
            {
                localOnly = true;
                localRecover = true;
                OooLog.Info(
                    $"OOO Land: Core pool incomplete for {BranchService.ShortRecordId(atRecordId)} "
                    + "- using local ground truth.");
            }
            else
            {
                EsiPlatformClient.EmitFireAndForget("offline.land_blocked_pending_blobs", new Dictionary<string, object>
                {
                    ["vault_id"] = vaultId,
                    ["record_id"] = atRecordId ?? "",
                });
                return LandResult.Fail(
                    "This record is missing geometry blobs on Core. Click Retry sync, then Land again.");
            }
        }

        if (!force && string.Equals(session.LandedRecordId, atRecordId, StringComparison.Ordinal))
            return new LandResult(true, 0, 0, atRecordId, null);

        // HARD LOCK: Seal / tip highlight must never Purge+rebuild when the canvas already
        // shows this moment (wrong-direction geometry after Seal came from tip re-Land).
        // Still rebuild when the last Land skipped pool blobs (retry path).
        if (ShouldSkipRebuild(
                force,
                session.LastLandSkipped,
                GeometryLock.ViewportAlreadyAtTip(session, atRecordId),
                GeometryLock.ViewportShowsRecord(session, atRecordId)))
        {
            session.ViewingRecordId = atRecordId;
            if (GeometryLock.ViewportAlreadyAtTip(session, atRecordId))
            {
                session.HistoryPreviewActive = false;
                session.LandedRecordId = null;
                session.LandedRecordLabel = null;
                session.ClearPastEditBase();
            }
            OooLog.Debug(
                $"OOO Land: skip rebuild @ {BranchService.ShortRecordId(atRecordId)} "
                + "(canvas already shows this moment; geometry hard lock).");
            return new LandResult(true, 0, 0, atRecordId, null);
        }

        session.SuppressCapture = true;
        session.MaterialCaptureSuspended = true;
        try
        {
            HistoryResponse history;
            var usedLocalRecovery = false;
            SpatialEntityDto[] entities;
            string pullTimeline;

            if (localRecover)
            {
                // Zero-RTT Seal browse: rebuild from this machine's ground truth + local pool.
                // Use warmed pull entities when present (layers / appearance) — still no Core wait.
                history = new HistoryResponse
                {
                    TimelineHead = session.TimelineHead,
                    Entries = Array.Empty<HistoryEntry>(),
                };
                pullTimeline = session.TimelineId;
                if (LandPullCache.TryGet(vaultId, atRecordId, pullTimeline, out var warmed)
                    && warmed.Length > 0)
                {
                    entities = warmed;
                }
                else
                {
                    entities = Array.Empty<SpatialEntityDto>();
                }
                usedLocalRecovery = true;
                OooLog.Debug(
                    $"OOO Land: local-fast @ {BranchService.ShortRecordId(atRecordId)} "
                    + $"(skip Core RTT; pull-cache={(entities.Length > 0 ? "hit" : "miss")}).");
            }
            else
            {
                history = RecoverHistory.LoadMerged(client, session.ProjectId!, session.TimelineId);
                // Sheet-scope first so Land tip merge cannot adopt another sheet's Working tip.
                history = EchoSheetScope.FilterHistory(session, history, doc);
                // Never rewind tip during Land preview (same race that forced concurrent forks).
                session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, history);

                try
                {
                    pullTimeline = BranchLand.ResolvePullTimeline(client, session, atRecordId);
                    if (!string.Equals(pullTimeline, session.TimelineId, StringComparison.Ordinal))
                        OooLog.Debug(
                            $"OOO Land @ {atRecordId}: replaying shared history on main (branch view stays on {session.TimelineId.Replace("tl_", "")})");

                    entities = BranchLand.EntitiesForLand(client, session, atRecordId, out pullTimeline);
                }
                catch (Exception ex)
                {
                    // Core may have wiped the vault - land from local ground truth alone.
                    OooLog.Info($"OOO Land: using local recovery ({ex.Message}).");
                    pullTimeline = session.TimelineId;
                    entities = Array.Empty<SpatialEntityDto>();
                    usedLocalRecovery = true;
                }
            }

            var desired = new Dictionary<string, SpatialEntityDto>(StringComparer.Ordinal);
            var layerEntities = new List<SpatialEntityDto>();
            var layerNodesAtRecord = new HashSet<Guid>();
            foreach (var entity in entities)
            {
                if (entity.Removed) continue;
                if (MaterialCaptureService.TryParseLayerNode(entity.NodeId, out var layerId))
                {
                    layerEntities.Add(entity);
                    layerNodesAtRecord.Add(layerId);
                    continue;
                }

                if (entity.Transform.Matrix is not { Length: 16 }) continue;
                desired[entity.NodeId] = entity;
            }

            var recordIndex = HistoryIndexService.BuildRecordIndex(history);
            if (TimelineRepair.ShouldEnrichFromSession(session, atRecordId))
                TimelineRepair.EnrichDesiredFromSession(doc, session, atRecordId, recordIndex, desired);

            SelfLearnService.MergeGroundTruthIntoDesired(
                session, session.ProjectId!, atRecordId, desired);
            // Tip-lock: Merge ignores Idle photos stamped under the wrong tip. Capture-time
            // seed + Core pull remain enough for Land (Idle success is never required).

            // Refuse empty rebuild: PurgeAll with nothing to add wiped/froze the canvas on 404.
            if (desired.Count == 0 && layerEntities.Count == 0)
            {
                session.LastLandSkipped = 0;
                return LandResult.Fail(
                    "Nothing to Land for this moment (Core missing and no local geometry). "
                    + "Canvas unchanged.");
            }

            var applied = 0;
            var landUsedUndoRecord = false;
            var skipped = 0;
            var removed = 0;
            var rebuiltFromPool = 0;
            var keptGuids = new HashSet<Guid>();
            var undo = previewOnly ? 0 : doc.BeginUndoRecord($"OOO Land @ {atRecordId}");
            landUsedUndoRecord = undo > 0;
            try
            {
                // Land writes Echo back into Working. Exit preview first so a visible warm-cache
                // object cannot survive the purge and overlap the newly materialized geometry.
                SealGeometryCache.PrepareForAbsoluteLand(doc, session);

                // Absolute rebuild: wipe the viewport and remap from Core — incremental Replace left orphans
                // when jumping between history rows (Mirror → Trim showed wrong shapes).
                // Trace ghosts survive: the pad stays on the desk while Looking (Phase C).
                PurgeAllObjects(doc, session);
                session.BackupGenesisByNode();
                session.PrepareForAbsoluteLand();

                // 0. Restore layer definitions (color + render material like Emission) first, so any ByLayer
                //    object realized below picks up the layer appearance it had at this record.
                foreach (var layerEntity in layerEntities)
                    RestoreLayer(doc, session, client, layerEntity);

                // 0b. Revert layers to connect-time baseline BEFORE objects, so ByLayer color/material
                //     from HEAD cannot bleed when landing before any layer appearance record.
                var layersNeededAtRecord = new HashSet<Guid>();
                foreach (var kvp in desired)
                {
                    var baseline = session.GetAppearanceBaseline(kvp.Key) ?? AppearanceState.NeutralBaseline();
                    TrackLayerForObject(doc, kvp.Value.Appearance.Properties, baseline, layersNeededAtRecord);
                }

                foreach (var layerId in layersNeededAtRecord)
                {
                    if (layerNodesAtRecord.Contains(layerId)) continue;
                    RestoreLayerBaseline(doc, session, layerId);
                }

                // 1. Realize every desired node at its exact geometry + pose.
                foreach (var kvp in desired)
                {
                    var node = kvp.Key;
                    var entity = kvp.Value;
                    var matrix = entity.Transform.Matrix!;

                    // MEMORY #6: block definition blobs → InstanceDefinition + instance place.
                    if (string.Equals(
                            entity.Geometry?.Ref?.Format,
                            BlockDefinitionBlob.Format,
                            StringComparison.Ordinal))
                    {
                        var placed = TryLandBlockInstance(
                            doc, session, client, node, entity, matrix, ref rebuiltFromPool);
                        if (placed == Guid.Empty)
                        {
                            skipped++;
                            continue;
                        }

                        applied++;
                        keptGuids.Add(placed);
                        if (doc.Objects.FindId(placed) is { IsDeleted: false } realizedInst)
                        {
                            OooObjectIdentity.Stamp(doc, session, realizedInst, node);
                            var baseline = session.GetAppearanceBaseline(node) ?? AppearanceState.NeutralBaseline();
                            AppearanceState.ApplyAtRecord(
                                doc, realizedInst, entity.Appearance.Properties, baseline, landMode: true);
                            RestoreOrClearRenderMaterial(doc, session, client, realizedInst, node, entity);
                            session.SetAppearanceSnapshot(node, AppearanceState.Snapshot(realizedInst));
                            session.SetMaterialFingerprint(node, MaterialAsset.Fingerprint(realizedInst));
                            session.SetMaterialJson(node, entity.Appearance.Properties.TryGetValue("material", out var m)
                                ? m.GetRawText()
                                : "null");
                        }
                        continue;
                    }

                    var genesis = GetGenesisGeometry(
                        doc, session, client, node, entity, atRecordId, out var attrs, ref rebuiltFromPool);
                    if (genesis is null)
                    {
                        skipped++;
                        continue;
                    }

                    var geo = genesis.Duplicate();
                    geo.Transform(RhinoTransformUtil.FromMatrix(matrix));

                    var resultGuid = Guid.Empty;
                    var newId = AddGeometry(doc, geo, attrs);
                    if (newId == Guid.Empty)
                    {
                        skipped++;
                        OooLog.Debug($"OOO Land SKIP [{node}]: could not add geometry to document.");
                        continue;
                    }

                    session.SetGenesisSnapshot(newId, genesis.Duplicate(), TransformMatrix.Identity());
                    session.SetObject(newId, node, matrix);
                    resultGuid = newId;
                    applied++;
                    keptGuids.Add(newId);

                    // Restore how it looked at this record (1C): display color/source from the configuration,
                    // then (1C+) the full render material (Rhino PBR / V-Ray / Enscape, textures included).
                    if (resultGuid != Guid.Empty
                        && doc.Objects.FindId(resultGuid) is { IsDeleted: false } realized)
                    {
                        OooObjectIdentity.Stamp(doc, session, realized, node);
                        var baseline = session.GetAppearanceBaseline(node) ?? AppearanceState.NeutralBaseline();
                        AppearanceState.ApplyAtRecord(
                            doc, realized, entity.Appearance.Properties, baseline, landMode: true);
                        RestoreOrClearRenderMaterial(doc, session, client, realized, node, entity);

                        session.SetAppearanceSnapshot(node, AppearanceState.Snapshot(realized));
                        session.SetMaterialFingerprint(node, MaterialAsset.Fingerprint(realized));
                        session.SetMaterialJson(node, entity.Appearance.Properties.TryGetValue("material", out var m2)
                            ? m2.GetRawText()
                            : "null");

                        CaptureService.RefreshGeometryFingerprintAfterLand(
                            doc, session, client, realized, node);

                        OooLog.Debug(
                            $"OOO Land appearance [{node}]: {AppearanceState.DescribeLandAppearance(entity.Appearance.Properties, baseline, realized)}");

                        var bleed = AppearanceState.DiagnoseUnexpectedColor(
                            entity.Appearance.Properties, baseline, realized);
                        if (bleed is not null)
                            OooLog.Debug($"OOO Land appearance WARN [{node}]: {bleed}");
                    }
                }

                // 2. (Purge already cleared non-desired objects; sync session death markers for navigation.)
                session.SyncLifecycleFromConfiguration(atRecordId, entities);

                doc.Views.Redraw();
            }
            finally
            {
                if (undo > 0)
                    doc.EndUndoRecord(undo);
            }

            session.ViewingRecordId = atRecordId;
            if (previewOnly
                && !string.IsNullOrEmpty(history.TimelineHead)
                && string.Equals(atRecordId, history.TimelineHead, StringComparison.Ordinal))
            {
                session.LandedRecordId = null;
                session.LandedRecordLabel = null;
                session.HistoryPreviewActive = false;
                session.ClearPastEditBase();
            }
            else
            {
                session.LandedRecordId = atRecordId;
                // Sticky base so Time Machine options survive until the edit is recorded.
                session.SetPastEditBase(atRecordId, session.LandedRecordLabel);
                if (previewOnly)
                    session.HistoryPreviewActive = true;
                else
                {
                    session.HistoryPreviewActive = false;
                    if (landUsedUndoRecord)
                        session.ExpectLandUndoRevert = true;
                }
            }

            session.LastLandSkipped = skipped;
            LearningJournal.RecordLand(applied, skipped, removed, rebuiltFromPool);
            if (rebuiltFromPool > 0)
                OooLog.Debug(
                    $"OOO: rebuilt {rebuiltFromPool} object(s) from the Core pool (recovered after a close-without-save).");
            // One-line summary for users; per-node appearance is OOO_DEBUG only.
            OooLog.Info(
                $"OOO Land: {applied} object(s)"
                + (skipped > 0 ? $", {skipped} skipped" : "")
                + ".");
            EsiPlatformClient.EmitFireAndForget("land.completed", new Dictionary<string, object>
            {
                ["ok"] = true,
                ["record_id"] = atRecordId,
                ["applied"] = applied,
                ["skipped"] = skipped,
            });
            // Preview Lands must not schedule Idle refresh/upload: RefreshAll can re-fire row
            // selection and re-Land forever (Creating meshes + "OOO Land: N object(s)" loop).
            // Local-recovery / skipped Lands also skip Idle work — retry is explicit Land here.
            if (!previewOnly && !usedLocalRecovery && skipped == 0)
            {
                PostRecordWorkService.Schedule(
                    doc,
                    session,
                    client,
                    atRecordId,
                    session.LandedRecordLabel ?? $"Land @ {atRecordId}");
            }
            return new LandResult(true, applied, skipped, atRecordId, null, removed);
        }
        catch (Exception ex)
        {
            return LandResult.Fail(ex.Message);
        }
        finally
        {
            session.SuppressCapture = false;
            session.MaterialCaptureSuspended = false;
        }
    }

    internal static bool ShouldSkipRebuild(
        bool force,
        int lastLandSkipped,
        bool viewportAlreadyAtTip,
        bool viewportShowsRecord) =>
        !force && lastLandSkipped == 0 && (viewportAlreadyAtTip || viewportShowsRecord);

    private static Guid TryLandBlockInstance(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string node,
        SpatialEntityDto entity,
        double[] matrix,
        ref int rebuiltFromPool)
    {
        var hash = entity.GeometryContentHash;
        if (string.IsNullOrWhiteSpace(hash) || string.IsNullOrEmpty(session.ProjectId))
            return Guid.Empty;

        byte[]? bytes = null;
        if (LocalGeometryPool.TryGet(session.ProjectId!, hash!, out var local) && local.Length > 0)
            bytes = local;
        else
        {
            try
            {
                bytes = client.PoolGetAsync(session.ProjectId!, hash!).GetAwaiter().GetResult();
                if (bytes is { Length: > 0 })
                    LocalGeometryPool.Put(session.ProjectId!, hash!, bytes);
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO Land block fetch failed for {node} ({ex.Message}).");
                return Guid.Empty;
            }
        }

        if (bytes is null || bytes.Length == 0) return Guid.Empty;

        var idefIndex = BlockDefinitionBlob.ImportDefinition(doc, bytes, preferredName: $"ooo_{node}");
        if (idefIndex < 0) return Guid.Empty;

        var worldXf = RhinoTransformUtil.FromMatrix(matrix);
        var id = BlockDefinitionBlob.AddInstance(doc, idefIndex, worldXf, attrs: null);
        if (id == Guid.Empty) return Guid.Empty;

        rebuiltFromPool++;
        session.SetObject(id, node, matrix);
        return id;
    }

    /// <summary>
    /// Identity-pose geometry for a node at this record: pool blob from Core replay is authoritative.
    /// </summary>
    private static GeometryBase? GetGenesisGeometry(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string node,
        SpatialEntityDto entity,
        string atRecordId,
        out ObjectAttributes? attrs,
        ref int rebuiltFromPool)
    {
        attrs = null;
        var hash = entity.GeometryContentHash;

        if (hash is { Length: > 0 })
        {
            if (session.TryGetGenesisByHash(hash, out var cached))
                return cached;

            // Local mirror first: PoolGetAsync tries Core before the mirror, which made every
            // "local-fast" Land pay one blocking RTT per object (block instances already did this).
            if (LocalGeometryPool.TryGet(session.ProjectId!, hash, out var localBytes)
                && localBytes.Length > 0
                && RhinoGeometryBlob.TryDeserialize(localBytes, out var localGeo, out var localAttrs)
                && localGeo is not null)
            {
                session.CacheGenesisByHash(hash, localGeo);
                attrs = localAttrs;
                rebuiltFromPool++;
                return localGeo;
            }

            try
            {
                var bytes = client.PoolGetAsync(session.ProjectId!, hash).GetAwaiter().GetResult();
                if (RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out var poolAttrs) && geo is not null)
                {
                    session.CacheGenesisByHash(hash, geo);
                    attrs = poolAttrs;
                    rebuiltFromPool++;
                    return geo;
                }
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO: pool fetch failed for {node} ({ex.Message}).");
            }
        }

        // Local genesis backup when Core pool 404s: only if shape hash still matches
        // (or this is the connect genesis row). Wrong-shape fallback would break scrub.
        if (session.TryGetGenesisBackupForNode(node, out var genesisSnap)
            && (string.Equals(atRecordId, session.GenesisRecordId, StringComparison.Ordinal)
                || (hash is { Length: > 0 }
                    && session.TryGetGeomShape(node, out var localHash)
                    && string.Equals(localHash, hash, StringComparison.Ordinal))))
            return genesisSnap.Geometry;

        if (hash is { Length: > 0 })
            OooLog.Debug($"OOO Land WARN [{node}]: no pool geometry for {hash} at {atRecordId}.");
        else
            OooLog.Debug($"OOO Land WARN [{node}]: no geometry ref in Core at {atRecordId}.");

        return null;
    }

    private static void PurgeAllObjects(RhinoDoc doc, DocumentSession session)
    {
        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject).ToList())
        {
            if (obj.IsDeleted) continue;
            if (session.IsTraceGhost(obj.Id)) continue;
            // Keep warm Seal/Moment cache sets for ~0s show/hide scrub.
            if (SealGeometryCache.IsCacheObject(obj)) continue;
            doc.Objects.Delete(obj, quiet: true);
        }
    }

    /// <summary>
    /// Restore render material at this record, or CLEAR it when this moment predates any material assignment.
    /// </summary>
    private static void RestoreOrClearRenderMaterial(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        RhinoObject obj,
        string node,
        SpatialEntityDto entity)
    {
        if (entity.Appearance.Properties.TryGetValue("material", out var matEl)
            && matEl.ValueKind == System.Text.Json.JsonValueKind.Object
            && matEl.TryGetProperty("blob", out var blobEl)
            && blobEl.ValueKind == System.Text.Json.JsonValueKind.String
            && blobEl.GetString() is { Length: > 0 } hash)
        {
            try
            {
                var bytes = client.PoolGetAsync(session.ProjectId!, hash).GetAwaiter().GetResult();
                var material = MaterialAsset.Deserialize(bytes);
                if (material is not null && MaterialAsset.AssignToObject(doc, obj, material))
                    session.SetMaterialFingerprint(node, MaterialAsset.Fingerprint(obj));
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO: render material restore failed for {node} ({ex.Message}).");
            }
            return;
        }

        if (MaterialAsset.ClearFromObject(doc, obj))
            session.SetMaterialFingerprint(node, 0);
    }

    /// <summary>
    /// Restore a layer's recorded appearance (display color + render material such as Emission) at this
    /// moment. When a property is absent from the configuration, revert layer material to unassigned so
    /// landing before Emission does not keep a later layer material.
    /// </summary>
    private static void RestoreLayer(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        SpatialEntityDto entity)
    {
        if (!MaterialCaptureService.TryParseLayerNode(entity.NodeId, out var layerId)) return;
        var layer = doc.Layers.FindId(layerId);
        if (layer is null) return;

        var props = entity.Appearance.Properties;
        var changed = false;

        if (props.TryGetValue("color", out var colEl)
            && colEl.ValueKind == System.Text.Json.JsonValueKind.String
            && AppearanceState.TryParseHex(colEl.GetString() ?? "", out var color)
            && layer.Color.ToArgb() != color.ToArgb())
        {
            layer.Color = color;
            changed = true;
        }

        if (props.TryGetValue("material", out var matEl))
        {
            if (matEl.ValueKind == System.Text.Json.JsonValueKind.Object
                && matEl.TryGetProperty("blob", out var blobEl)
                && blobEl.ValueKind == System.Text.Json.JsonValueKind.String
                && blobEl.GetString() is { Length: > 0 } hash)
            {
                try
                {
                    var bytes = client.PoolGetAsync(session.ProjectId!, hash).GetAwaiter().GetResult();
                    var material = MaterialAsset.Deserialize(bytes);
                    if (material is not null && MaterialAsset.AssignToLayer(doc, layer, material))
                        changed = true;
                }
                catch (Exception ex)
                {
                    OooLog.Debug($"OOO: layer material restore failed for {layer.Name} ({ex.Message}).");
                }
            }
            else if (matEl.ValueKind == System.Text.Json.JsonValueKind.Null)
            {
                if (MaterialAsset.ClearFromLayer(layer))
                    changed = true;
            }
        }
        else if (layer.RenderMaterialIndex >= 0 || layer.RenderMaterial is not null)
        {
            if (MaterialAsset.ClearFromLayer(layer))
                changed = true;
        }

        _ = changed; // layer edits are immediate in Rhino 8; no CommitChanges needed.

        var fp = $"#{layer.Color.R:X2}{layer.Color.G:X2}{layer.Color.B:X2}|{layer.RenderMaterial?.RenderHash ?? 0UL}";
        session.SetLayerFingerprint(layerId, fp);
    }

    private static void TrackLayerForObject(
        RhinoDoc doc,
        IReadOnlyDictionary<string, System.Text.Json.JsonElement> config,
        IReadOnlyDictionary<string, string> baseline,
        HashSet<Guid> layersNeeded)
    {
        if (AppearanceState.TryResolveLayerGuid(config, baseline, out var layerId))
            layersNeeded.Add(layerId);
    }

    /// <summary>Revert a layer to its connect-time baseline when landing before any layer appearance record.</summary>
    private static void RestoreLayerBaseline(RhinoDoc doc, DocumentSession session, Guid layerId)
    {
        var layer = doc.Layers.FindId(layerId);
        if (layer is null) return;

        var json = session.GetLayerJson(layerId);
        if (json is not null)
        {
            try
            {
                var hex = System.Text.Json.JsonSerializer.Deserialize<string>(json);
                if (hex is not null && AppearanceState.TryParseHex(hex, out var color)
                    && layer.Color.ToArgb() != color.ToArgb())
                    layer.Color = color;
            }
            catch
            {
                // best-effort
            }
        }

        MaterialAsset.ClearFromLayer(layer);
        var fp = $"#{layer.Color.R:X2}{layer.Color.G:X2}{layer.Color.B:X2}|{layer.RenderMaterial?.RenderHash ?? 0UL}";
        session.SetLayerFingerprint(layerId, fp);
    }

    public static LandResult ReturnToLatest(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return LandResult.Fail("Not connected — Connect (dc).");

        string? target = null;
        try
        {
            target = RecoverHistory.ResolveRecoverLandTarget(
                client, session, session.ProjectId!, requireLocalPool: false);
            session.TimelineHead = target;
        }
        catch
        {
            // use cached head
        }

        if (string.IsNullOrEmpty(target))
            target = session.TimelineHead;

        if (string.IsNullOrEmpty(target))
            return LandResult.Fail("No timeline head — Connect (dc) first.");

        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = null;
        session.HistoryPreviewActive = false;
        session.ClearPastEditBase();
        return ApplySpatial(doc, session, client, target!, force: true, previewOnly: false);
    }

    public static LandResult ReturnToSavedSync(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return LandResult.Fail("Not connected — Connect (dc).");

        if (string.IsNullOrEmpty(session.SyncedRecordId))
            return LandResult.Fail("No saved sync point — save the .3dm while connected to OOO.");

        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = null;
        session.ClearPastEditBase();
        return ApplySpatial(doc, session, client, session.SyncedRecordId, force: true);
    }

    private static Guid AddGeometry(RhinoDoc doc, GeometryBase geo, ObjectAttributes? attrs = null)
    {
        if (attrs is not null)
            return geo switch
            {
                Brep b => doc.Objects.AddBrep(b, attrs),
                Extrusion e => doc.Objects.AddExtrusion(e, attrs),
                Mesh m => doc.Objects.AddMesh(m, attrs),
                SubD d => doc.Objects.AddSubD(d, attrs),
                Curve c => doc.Objects.AddCurve(c, attrs),
                Surface s => doc.Objects.AddSurface(s, attrs),
                PointCloud pc => doc.Objects.AddPointCloud(pc, attrs),
                global::Rhino.Geometry.Point p => doc.Objects.AddPoint(p.Location, attrs),
                _ => Guid.Empty,
            };

        return geo switch
        {
            Brep b => doc.Objects.AddBrep(b),
            Extrusion e => doc.Objects.AddExtrusion(e),
            Mesh m => doc.Objects.AddMesh(m),
            SubD d => doc.Objects.AddSubD(d),
            Curve c => doc.Objects.AddCurve(c),
            Surface s => doc.Objects.AddSurface(s),
            PointCloud pc => doc.Objects.AddPointCloud(pc),
            global::Rhino.Geometry.Point p => doc.Objects.AddPoint(p.Location),
            _ => Guid.Empty,
        };
    }

    private static bool SetObjectVisible(
        RhinoDoc doc,
        DocumentSession session,
        RhinoObject obj,
        bool visible)
    {
        if (obj.Attributes.Visible == visible) return false;

        var attrs = obj.Attributes.Duplicate();
        attrs.Visible = visible;
        doc.Objects.ModifyAttributes(obj, attrs, quiet: true);

        if (visible)
            session.LandHiddenObjectIds.Remove(obj.Id);
        else
            session.LandHiddenObjectIds.Add(obj.Id);

        return true;
    }

    public readonly struct LandResult
    {
        public LandResult(bool ok, int applied, int skipped, string? recordId, string? error, int hidden = 0)
        {
            Ok = ok;
            Applied = applied;
            Skipped = skipped;
            RecordId = recordId;
            Error = error;
            Hidden = hidden;
        }

        public bool Ok { get; }
        public int Applied { get; }
        public int Skipped { get; }
        public int Hidden { get; }
        public string? RecordId { get; }
        public string? Error { get; }

        public static LandResult Fail(string error) => new(false, 0, 0, null, error);
    }
}
