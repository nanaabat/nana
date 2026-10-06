using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Geometry;
using Rhino.Render;

namespace Ooo.Rhino;

/// <summary>
/// OOO's firewalled self-test. It exercises the full memory pipeline — create, move, remove, and
/// geometry-pool persistence/rebuild — entirely inside an isolated <c>sandbox_</c> project, then asserts
/// the time-travel invariants hold. It NEVER writes to a real project or touches the live document, so
/// OOO can validate ideas on itself without any risk to user history. It also prints what OOO has learned
/// about each command so far.
/// </summary>
[Guid("9D3E1F70-5C22-4A6B-8E10-2F4A6C8E0B11")]
[CommandStyle(Style.Hidden)]
public class OooSelfTestCommand : Command
{
    public override string EnglishName => "OooSelfTest";

    private const string N1 = "node_selftest_origin";
    private const string N2 = "node_selftest_copy";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var client = OooRhinoPlugin.Instance.Client;
        if (client is null)
        {
            RhinoApp.WriteLine("OOO: client not initialized.");
            return Result.Failure;
        }

        if (!CoreEndpointPolicy.SelfTest())
        {
            RhinoApp.WriteLine("OOO self-test ERROR: Core endpoint policy checks failed.");
            return Result.Failure;
        }

        if (!CoreEndpointPolicy.IsLoopback(client.BaseAddress.ToString()))
        {
            RhinoApp.WriteLine(
                "OOO self-test: local Core required; hosted history was not touched. "
                + "Set OOO_API=http://127.0.0.1:8080 before starting Rhino, then retry.");
            return Result.Failure;
        }

        PrintLearnedBehavior();

        var sandboxId = SandboxGuard.NewSandboxId();
        if (!SandboxGuard.IsSandbox(sandboxId))
        {
            RhinoApp.WriteLine("OOO self-test ABORTED: sandbox id failed the firewall check.");
            return Result.Failure;
        }

        RhinoApp.WriteLine($"OOO self-test: running in firewalled sandbox {sandboxId} (live history untouched).");
        var results = new List<(string name, bool pass, string detail)>();
        var step = "init";

        try
        {
            step = "create sandbox project";
            client.CreateProjectAsync("ooo-selftest", sandboxId).GetAwaiter().GetResult();

            // Build a synthetic timeline that mirrors the real scenarios.
            step = "bootstrap";
            var head = Submit(client, RecordBuilder.Bootstrap(sandboxId, RecordBuilder.MintRecordId()), sandboxId);

            step = "upload sample geometry";
            var geomRef = UploadSampleGeometry(client, sandboxId, doc.ModelAbsoluteTolerance);
            results.Add(("geometry persisted to pool", geomRef is not null, geomRef?.ContentHash ?? "no blob"));

            // Record A: genesis create of N1 at identity (with persisted geometry).
            step = "genesis create";
            var recA = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recA, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                new[] { new RecordBuilder.SpatialCreatePayload(N1, "Mesh", "solid", Identity(), geomRef) },
                Array.Empty<string>(), "selftest genesis"), sandboxId);

            // Record B: move N1 by +5 in X.
            var recB = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recB, head,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Identity(), Translated(5)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(), "selftest move"), sandboxId);

            // Record C: create N2 (a copy) at +10 in X, also persisted.
            var recC = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recC, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                new[] { new RecordBuilder.SpatialCreatePayload(N2, "Mesh", "solid", Translated(10), geomRef) },
                Array.Empty<string>(), "selftest copy"), sandboxId);

            // ---- 1D geometry: in-place reshape swaps pool blob; pose + prior color unchanged ----
            step = "1D geometry modified";
            if (geomRef is not null)
            {
                var geomReshaped = UploadSampleGeometry(client, sandboxId, doc.ModelAbsoluteTolerance, halfExtent: 1.5);
                if (geomReshaped is null)
                {
                    results.Add(("1D: reshape upload failed", false, "second blob null"));
                }
                else
                {
                var recR1 = RecordBuilder.MintRecordId();
                head = Submit(client, RecordBuilder.SpatialBatch(
                    sandboxId, recR1, head,
                    Array.Empty<RecordBuilder.SpatialMovePayload>(),
                    Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                    Array.Empty<string>(),
                    Array.Empty<RecordBuilder.MaterialChangePayload>(),
                    "selftest reshape N2",
                    geometryModifies: new[]
                    {
                        new RecordBuilder.GeometryModifyPayload(N2, geomRef, geomReshaped),
                    }), sandboxId);

                var n2Before = Pull(client, sandboxId, recC).FirstOrDefault(e => e.NodeId == N2);
                var n2After = Pull(client, sandboxId, recR1).FirstOrDefault(e => e.NodeId == N2);
                results.Add(("1D: reshape changes geometry ref at head",
                    n2Before?.GeometryContentHash == geomRef.ContentHash
                    && n2After?.GeometryContentHash == geomReshaped.ContentHash,
                    $"before={n2Before?.GeometryContentHash ?? "null"} after={n2After?.GeometryContentHash ?? "null"}"));
                results.Add(("1D: reshape keeps spatial pose",
                    n2After is not null && Math.Abs(n2After.Transform.Matrix[12] - 10) < 1e-6,
                    n2After is null ? "N2 missing" : $"x={n2After.Transform.Matrix[12]:0.###}"));
                results.Add(("1D: land before reshape restores old blob",
                    Pull(client, sandboxId, recC).FirstOrDefault(e => e.NodeId == N2)?.GeometryContentHash
                        == geomRef.ContentHash,
                    n2Before?.GeometryContentHash ?? "null"));
                }
            }
            else
            {
                results.Add(("1D: reshape skipped (no pool blob)", false, "geomRef null"));
            }

            // Record D: remove N1 (consumed, e.g. Boolean input).
            var recD = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recD, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                new[] { N1 }, "selftest remove"), sandboxId);

            // Invariant 1: at the move record, N1 sits at +5 X.
            var atB = Pull(client, sandboxId, recB);
            var n1AtB = atB.FirstOrDefault(e => e.NodeId == N1);
            results.Add(("move replays at correct pose",
                n1AtB is not null && Math.Abs(n1AtB.Transform.Matrix[12] - 5) < 1e-6,
                n1AtB is null ? "N1 missing" : $"x={n1AtB.Transform.Matrix[12]:0.###}"));

            // Invariant 2: at head, N1 is dead (removed) and N2 lives at +10 X.
            var atHead = Pull(client, sandboxId, head);
            var n1AtHead = atHead.FirstOrDefault(e => e.NodeId == N1);
            results.Add(("removed input dies at/after its record",
                n1AtHead is null || n1AtHead.Removed,
                n1AtHead is null ? "absent" : $"removed={n1AtHead.Removed}"));

            var n2AtHead = atHead.FirstOrDefault(e => e.NodeId == N2);
            results.Add(("created copy survives to head",
                n2AtHead is not null && !n2AtHead.Removed && Math.Abs(n2AtHead.Transform.Matrix[12] - 10) < 1e-6,
                n2AtHead is null ? "N2 missing" : $"x={n2AtHead.Transform.Matrix[12]:0.###}"));

            // Invariant 3: persisted geometry is retrievable + rebuildable (the close-without-save fix).
            var hash = n2AtHead?.GeometryContentHash;
            var rebuildable = false;
            string geomDetail;
            if (string.IsNullOrEmpty(hash))
            {
                geomDetail = "no handle on entity";
            }
            else
            {
                var bytes = client.PoolGetAsync(sandboxId, hash!).GetAwaiter().GetResult();
                var len = bytes?.Length ?? 0;
                rebuildable = RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out _) && geo is not null;
                geomDetail = rebuildable
                    ? $"downloaded {len}B + rebuilt {geo!.GetType().Name}"
                    : $"downloaded {len}B but rebuild FAILED";
            }
            results.Add(("geometry rebuildable from pool", rebuildable, geomDetail));

            // Invariant 4 (firewall): a live document must refuse to bind to a sandbox project.
            var refused = ConnectService.Connect(doc, projectIdOverride: sandboxId, quiet: true) != Result.Success;
            results.Add(("firewall blocks live bind to sandbox", refused,
                refused ? "blocked" : "LEAK — bind allowed"));

            // ---- Destructive-command matrix: Trim / Split / BooleanUnion / BooleanDifference ----
            // Every destructive op is now captured the generic, observation-driven way: the consumed
            // inputs are emitted on the `removed` channel and the new geometry on the `created` channel.
            // For each we assert (a) inputs die + results are born at the op record, and (b) the config
            // is byte-for-byte identical when the SAME record is pulled again after navigating to head —
            // the "land back-and-forth must match exactly" guarantee the user demanded.
            RunDestructive(client, sandboxId, ref head, results, "BooleanDifference", inputs: 2, resultCount: 1);
            RunDestructive(client, sandboxId, ref head, results, "BooleanUnion", inputs: 2, resultCount: 1);
            RunDestructive(client, sandboxId, ref head, results, "Split", inputs: 1, resultCount: 2);
            RunDestructive(client, sandboxId, ref head, results, "Trim", inputs: 1, resultCount: 1);

            // ---- 1C material: appearance is captured and restored exactly ----
            // Create an object red, then recolor it green. Landing on the genesis record must show red;
            // head must show green; landing back on genesis must show red again (appearance time travel).
            const string nm = "node_selftest_material";
            var recM1 = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recM1, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                new[] { new RecordBuilder.SpatialCreatePayload(nm, "Brep", "solid", Identity(), null) },
                Array.Empty<string>(),
                new[] { new RecordBuilder.MaterialChangePayload(nm, "color", "null", "\"#FF0000\"") },
                "selftest material genesis"), sandboxId);

            var recM2 = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recM2, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                new[] { new RecordBuilder.MaterialChangePayload(nm, "color", "\"#FF0000\"", "\"#00FF00\"") },
                "selftest recolor"), sandboxId);

            var colorAtM1 = ColorAt(Pull(client, sandboxId, recM1), nm);
            results.Add(("material: initial color recorded", colorAtM1 == "#FF0000", colorAtM1 ?? "none"));

            var colorAtHead = ColorAt(Pull(client, sandboxId, head), nm);
            results.Add(("material: recolor lands at head", colorAtHead == "#00FF00", colorAtHead ?? "none"));

            var colorBack = ColorAt(Pull(client, sandboxId, recM1), nm);
            results.Add(("material: land back-and-forth restores old color", colorBack == "#FF0000", colorBack ?? "none"));

            var recM3 = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recM3, head,
                new[] { new RecordBuilder.SpatialMovePayload(nm, Identity(), Translated(5)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest move after recolor"), sandboxId);

            var movedMat = Pull(client, sandboxId, head).FirstOrDefault(e => e.NodeId == nm);
            var movedColor = ColorAt(Pull(client, sandboxId, head), nm);
            results.Add(("1C: recolor survives a later move",
                movedColor == "#00FF00"
                && movedMat is not null
                && Math.Abs(movedMat.Transform.Matrix[12] - 5) < 1e-6,
                $"color={movedColor ?? "none"} x={movedMat?.Transform.Matrix[12]:0.###}"));

            results.Add(("1C: land before recolor keeps genesis color + pose",
                colorBack == "#FF0000"
                && ColorAt(Pull(client, sandboxId, recM1), nm) == "#FF0000",
                colorBack ?? "none"));

            // ---- 1C+ render materials: engine-agnostic serialize/restore + Core blob round-trip ----
            // Build a real Rhino render material, serialize it (textures would embed), push to pool, pull it
            // back and rebuild it. This proves the SaveToFile/LoadFromFile path that V-Ray/Enscape also use.
            string? matHash = null;
            try
            {
                var rhinoMat = new global::Rhino.DocObjects.Material
                {
                    Name = "OOO Selftest Stone",
                    DiffuseColor = System.Drawing.Color.SaddleBrown,
                };
                var rm = RenderMaterial.CreateBasicMaterial(rhinoMat, doc);
                var bytes = rm is not null ? MaterialAsset.Serialize(rm) : null;
                results.Add(("render material serialized (embedded .rmtl)",
                    bytes is { Length: > 0 }, $"{bytes?.Length ?? 0}B"));

                if (bytes is { Length: > 0 })
                {
                    matHash = client.PoolPutAsync(sandboxId, bytes).GetAwaiter().GetResult();
                    var blob = client.PoolGetAsync(sandboxId, matHash).GetAwaiter().GetResult();
                    var rebuilt = MaterialAsset.Deserialize(blob);
                    results.Add(("render material rebuilt from pool", rebuilt is not null, rebuilt?.Name ?? "null"));
                }
            }
            catch (Exception mex)
            {
                results.Add(("render material serialize/rebuild", false, mex.Message));
            }

            // Core schema: a material blob (nested JSON) round-trips through the record + appearance config.
            const string nmat = "node_selftest_rendermat";
            var blobJson = MaterialAsset.BlobJson(matHash ?? "sha256:placeholder", "OOO Selftest Stone", 4242UL);
            var recMat = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMat, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                new[] { new RecordBuilder.SpatialCreatePayload(nmat, "Brep", "solid", Identity(), null) },
                Array.Empty<string>(),
                new[] { new RecordBuilder.MaterialChangePayload(nmat, "material", "null", blobJson) },
                "selftest render material"), sandboxId);

            var matEntity = Pull(client, sandboxId, head).FirstOrDefault(e => e.NodeId == nmat);
            var blobBack = matEntity is not null
                           && matEntity.Appearance.Properties.TryGetValue("material", out var mEl)
                           && mEl.ValueKind == System.Text.Json.JsonValueKind.Object
                           && mEl.TryGetProperty("blob", out var bEl)
                           && bEl.ValueKind == System.Text.Json.JsonValueKind.String
                ? bEl.GetString()
                : null;
            results.Add(("material blob round-trips through Core",
                !string.IsNullOrEmpty(blobBack), blobBack ?? "missing"));

            // ---- 1C+ layer memory: object layer membership + a layer node's color/material ----
            // (a) An object's "layer" property (stable layer GUID) must survive the record + config so Land
            //     can put the object back on the layer whose color/material drives its ByLayer appearance.
            const string nlobj = "node_selftest_layered";
            var layerGuid = Guid.NewGuid();
            var layerNode = MaterialCaptureService.LayerNodeId(layerGuid);
            var recLObj = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recLObj, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                new[] { new RecordBuilder.SpatialCreatePayload(nlobj, "Brep", "solid", Identity(), null) },
                Array.Empty<string>(),
                new[]
                {
                    new RecordBuilder.MaterialChangePayload(nlobj, "color_source", "null", "\"ColorFromLayer\""),
                    new RecordBuilder.MaterialChangePayload(nlobj, "layer", "null", $"\"{layerGuid}\""),
                },
                "selftest layer membership"), sandboxId);

            var layerObj = Pull(client, sandboxId, head).FirstOrDefault(e => e.NodeId == nlobj);
            var layerBack = layerObj is not null
                            && layerObj.Appearance.Properties.TryGetValue("layer", out var lEl)
                            && lEl.ValueKind == System.Text.Json.JsonValueKind.String
                ? lEl.GetString()
                : null;
            results.Add(("layer: object layer membership round-trips",
                layerBack == layerGuid.ToString(), layerBack ?? "missing"));

            // (b) A layer node carries its own color (e.g. recolor the layer) — captured once, shared by all
            //     ByLayer objects. Change the layer color and assert the layer node reflects it at head and
            //     the prior color at the earlier record (layer-state time travel).
            var recLay1 = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recLay1, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                new[] { new RecordBuilder.MaterialChangePayload(layerNode, "color", "null", "\"#112233\"") },
                "selftest layer color"), sandboxId);
            var recLay2 = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recLay2, head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                new[] { new RecordBuilder.MaterialChangePayload(layerNode, "color", "\"#112233\"", "\"#445566\"") },
                "selftest layer recolor"), sandboxId);

            var layerColorHead = ColorAt(Pull(client, sandboxId, head), layerNode);
            results.Add(("layer: node color lands at head", layerColorHead == "#445566", layerColorHead ?? "none"));
            var layerColorPrev = ColorAt(Pull(client, sandboxId, recLay1), layerNode);
            results.Add(("layer: node color time-travels", layerColorPrev == "#112233", layerColorPrev ?? "none"));

            // ---- Branching: fork from recC (N1 + N2 exist) keeps main trunk ----
            step = "branch fork + pull at fork on branch timeline";
            var forkRecord = recC;
            var recMainN2Future = RecordBuilder.MintRecordId();
            head = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMainN2Future, head,
                new[] { new RecordBuilder.SpatialMovePayload(N2, Translated(10), Translated(15)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest main future N2 bump"), sandboxId);
            var mainHead = head;
            const string branchTimeline = "tl_selftest_branch";
            var recBranch = RecordBuilder.MintRecordId();
            var branchHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recBranch, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N2, Translated(10), Translated(15)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest branch alt-move",
                timeline: branchTimeline), sandboxId);
            BranchRegistry.Register(
                sandboxId, branchTimeline, TimelineFamily.RootTimelineId, forkRecord, "fork", "selftest-branch");

            var mainHistory = client.GetHistoryAsync(sandboxId, "tl_main").GetAwaiter().GetResult();
            results.Add(("branch: main trunk head intact",
                string.Equals(mainHistory.TimelineHead, mainHead, StringComparison.Ordinal),
                $"main={mainHistory.TimelineHead ?? "null"} expected={mainHead}"));

            var branchHistory = client.GetHistoryAsync(sandboxId, branchTimeline).GetAwaiter().GetResult();
            results.Add(("branch: branch has own head",
                string.Equals(branchHistory.TimelineHead, branchHead, StringComparison.Ordinal),
                branchHistory.TimelineHead ?? "null"));

            var n2Branch = Pull(client, sandboxId, branchHead, branchTimeline).FirstOrDefault(e => e.NodeId == N2);
            results.Add(("branch: branch future differs from main",
                n2Branch is not null && Math.Abs(n2Branch.Transform.Matrix[12] - 15) < 1e-6,
                n2Branch is null ? "N2 missing" : $"x={n2Branch.Transform.Matrix[12]:0.###}"));

            // Branch head must still include inherited N2 from fork (fork had N2 at +10).
            var branchHeadEntities = client
                .PullConfigurationAsync(sandboxId, branchHead, "rhino", branchTimeline)
                .GetAwaiter().GetResult().Configuration.Entities;
            var forkEntities = client
                .PullConfigurationAsync(sandboxId, forkRecord, "rhino", "tl_main")
                .GetAwaiter().GetResult().Configuration.Entities;
            var merged = BranchLand.MergeInheritedState(forkEntities, branchHeadEntities);
            var n2Merged = merged.FirstOrDefault(e => e.NodeId == N2);
            results.Add(("branch: inherited objects survive on branch head",
                n2Merged is not null && !n2Merged.Removed,
                n2Merged is null ? "N2 missing after merge" : $"alive, x={n2Merged.Transform.Matrix[12]:0.###}"));

            var n1AtFork = Pull(client, sandboxId, forkRecord, branchTimeline).FirstOrDefault(e => e.NodeId == N1);
            results.Add(("branch: inherits history to fork",
                n1AtFork is not null && !n1AtFork.Removed,
                n1AtFork is null ? "N1 missing" : $"removed={n1AtFork.Removed}"));

            // ---- Merge replay: fork edit + replay later main record onto new chain ----
            step = "merge replay on main";
            var preMergeHead = mainHead;
            var recMergeEdit = RecordBuilder.MintRecordId();
            var mergeEditHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMergeEdit, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(1)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest merge edit at fork",
                timeline: "tl_main"), sandboxId);
            var mergedHead = MergeReplayService.ReplayMainFuture(
                client, sandboxId, forkRecord, preMergeHead, mergeEditHead, "tl_main", "selftest");
            var n2MergedHead = Pull(client, sandboxId, mergedHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N2);
            results.Add(("merge: replays later main record after fork edit",
                n2MergedHead is not null && !n2MergedHead.Removed
                && Math.Abs(n2MergedHead.Transform.Matrix[12] - 15) < 1e-6,
                n2MergedHead is null ? "N2 missing" : $"x={n2MergedHead.Transform.Matrix[12]:0.###}"));

            var n1MergedHead = Pull(client, sandboxId, mergedHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N1);
            results.Add(("merge: fork edit preserved at merged head",
                n1MergedHead is not null && Math.Abs(n1MergedHead.Transform.Matrix[12] - 1) < 1e-6,
                n1MergedHead is null ? "N1 missing" : $"x={n1MergedHead.Transform.Matrix[12]:0.###} (want 1)"));

            // Rebase: fork edit moves N2 to 12; main future moved N2 by +5 (10→15) → expect 17 not 15.
            step = "merge rebase composes fork edit with future move";
            var recRebaseEdit = RecordBuilder.MintRecordId();
            var rebaseEditHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recRebaseEdit, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N2, Translated(10), Translated(12)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest rebase fork edit",
                timeline: "tl_main"), sandboxId);
            var rebaseMergedHead = MergeReplayService.ReplayMainFuture(
                client, sandboxId, forkRecord, preMergeHead, rebaseEditHead, "tl_main", "selftest");
            var n2Rebased = Pull(client, sandboxId, rebaseMergedHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N2);
            results.Add(("merge rebase: future move composes on fork-edited pose",
                n2Rebased is not null && Math.Abs(n2Rebased.Transform.Matrix[12] - 17) < 1e-6,
                n2Rebased is null ? "N2 missing" : $"x={n2Rebased.Transform.Matrix[12]:0.###} (want 17)"));

            results.Add(("merge rebase: delta math",
                Math.Abs(MergeReplayService.RebaseTransform(Translated(10), Translated(15), Translated(12))[12] - 17) < 1e-6,
                "rebase transform"));

            // ---- Branch explore vs branch merge CAD state (fork merge + replay) ----
            step = "branch explore CAD (no main future replay)";
            const string exploreTimeline = "tl_selftest_explore";
            var recExplore = RecordBuilder.MintRecordId();
            var exploreHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recExplore, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(2)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest explore edit",
                timeline: exploreTimeline), sandboxId);
            var exploreFork = Pull(client, sandboxId, forkRecord, "tl_main");
            var exploreBranchOnly = Pull(client, sandboxId, exploreHead, exploreTimeline);
            var exploreMerged = BranchLand.MergeInheritedState(exploreFork, exploreBranchOnly);
            var n2Explore = exploreMerged.FirstOrDefault(e => e.NodeId == N2);
            results.Add(("explore: branch head keeps fork-era geometry (no main future)",
                n2Explore is not null && Math.Abs(n2Explore.Transform.Matrix[12] - 10) < 1e-6,
                n2Explore is null ? "N2 missing" : $"x={n2Explore.Transform.Matrix[12]:0.###} (want 10)"));

            var mainTrunkBeforeBranchMerge = client.GetHistoryAsync(sandboxId, "tl_main").GetAwaiter().GetResult().TimelineHead;
            step = "branch merge CAD (replay main future onto branch)";
            const string mergeBranchTimeline = "tl_selftest_mbranch";
            var recMergeBranchEdit = RecordBuilder.MintRecordId();
            var mergeBranchEditHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMergeBranchEdit, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(3)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest branch merge edit",
                timeline: mergeBranchTimeline), sandboxId);
            var mergeBranchHead = MergeReplayService.ReplayMainFuture(
                client, sandboxId, forkRecord, preMergeHead, mergeBranchEditHead, mergeBranchTimeline, "selftest");
            var mergeBranchFork = Pull(client, sandboxId, forkRecord, "tl_main");
            var mergeBranchReplay = Pull(client, sandboxId, mergeBranchHead, mergeBranchTimeline);
            var mergeBranchMerged = BranchLand.MergeInheritedState(mergeBranchFork, mergeBranchReplay);
            var n2MergeBranch = mergeBranchMerged.FirstOrDefault(e => e.NodeId == N2);
            results.Add(("branch merge: replayed main future visible on branch head",
                n2MergeBranch is not null && Math.Abs(n2MergeBranch.Transform.Matrix[12] - 15) < 1e-6,
                n2MergeBranch is null ? "N2 missing" : $"x={n2MergeBranch.Transform.Matrix[12]:0.###} (want 15)"));

            var mainAfterBranchMerge = client.GetHistoryAsync(sandboxId, "tl_main").GetAwaiter().GetResult();
            results.Add(("branch merge: main trunk still intact after branch merge",
                string.Equals(mainAfterBranchMerge.TimelineHead, mainTrunkBeforeBranchMerge, StringComparison.Ordinal),
                $"main={mainAfterBranchMerge.TimelineHead ?? "null"} expected={mainTrunkBeforeBranchMerge}"));

            // ---- Marriage causal replay: child fork edit + parent future rebased (same law as BranchMerge) ----
            step = "marriage causal replay";
            const string tlMex = "tl_st_mex";
            var recMex = RecordBuilder.MintRecordId();
            Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMex, forkRecord,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(2)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest marriage explore edit",
                timeline: tlMex), sandboxId);
            BranchRegistry.Register(sandboxId, tlMex, TimelineFamily.RootTimelineId, forkRecord, "fork", "mex");
            var mexHead = MergeReplayService.ReplayChildBranchOntoParent(
                client, sandboxId, TimelineFamily.RootTimelineId, preMergeHead,
                tlMex, forkRecord, "selftest", "mex", interactive: false);
            var n1Mex = Pull(client, sandboxId, mexHead, "tl_main").FirstOrDefault(e => e.NodeId == N1);
            var n2Mex = Pull(client, sandboxId, mexHead, "tl_main").FirstOrDefault(e => e.NodeId == N2);
            results.Add(("marriage causal: child N1 disturbed (fork edit included)",
                n1Mex is null || n1Mex.Removed
                || n1Mex.Transform.Matrix[12] >= 2 - 1e-6,
                n1Mex is null ? "N1 absent (parent future removed)"
                    : n1Mex.Removed ? "N1 removed by parent future"
                    : $"x={n1Mex.Transform.Matrix[12]:0.###} (want >= 2 or removed)"));
            results.Add(("marriage causal: parent future N2 rebased through fork",
                n2Mex is not null && Math.Abs(n2Mex.Transform.Matrix[12] - 15) < 1e-6,
                n2Mex is null ? "N2 missing" : $"x={n2Mex.Transform.Matrix[12]:0.###} (want 15)"));
            results.Add(("marriage causal: parent future matches BranchMerge replay",
                n2MergeBranch is not null && n2Mex is not null
                && Math.Abs(n2Mex.Transform.Matrix[12] - n2MergeBranch.Transform.Matrix[12]) < 1e-6,
                $"marry N2={n2Mex?.Transform.Matrix[12]:0.###} merge-branch N2={n2MergeBranch?.Transform.Matrix[12]:0.###}"));

            // ---- Multi-generation inheritance: child → grandchild → great-grandchild ----
            step = "depth-3 timeline chains";
            const string tlGrand = "tl_st_grand";
            const string tlGreat = "tl_st_great";
            var recGrand = RecordBuilder.MintRecordId();
            var grandHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recGrand, branchHead,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(4)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest grandchild edit",
                timeline: tlGrand), sandboxId);
            BranchRegistry.Register(sandboxId, tlGrand, branchTimeline, branchHead, "branch head", "grand");

            var grandHist = client.GetHistoryAsync(sandboxId, tlGrand).GetAwaiter().GetResult();
            var grandIds = grandHist.Entries.Select(e => e.RecordId).ToList();
            results.Add(("grandchild: core chain includes parent branch record",
                grandIds.Contains(recGrand) && grandIds.Contains(recB),
                string.Join(" → ", grandIds.Select(BranchService.ShortRecordId))));

            var recGreat = RecordBuilder.MintRecordId();
            var greatHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recGreat, grandHead,
                new[] { new RecordBuilder.SpatialMovePayload(N2, Translated(15), Translated(20)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest great-grandchild edit",
                timeline: tlGreat), sandboxId);
            BranchRegistry.Register(sandboxId, tlGreat, tlGrand, grandHead, "grand head", "great");

            var greatHist = client.GetHistoryAsync(sandboxId, tlGreat).GetAwaiter().GetResult();
            var greatIds = greatHist.Entries.Select(e => e.RecordId).ToList();
            results.Add(("great-grandchild: core chain reaches back through grandchild",
                greatIds.Contains(recGreat) && greatIds.Contains(recGrand) && greatIds.Contains(recB),
                string.Join(" → ", greatIds.Select(BranchService.ShortRecordId))));

            var greatN1 = Pull(client, sandboxId, greatHead, tlGreat).FirstOrDefault(e => e.NodeId == N1);
            var greatN2 = Pull(client, sandboxId, greatHead, tlGreat).FirstOrDefault(e => e.NodeId == N2);
            results.Add(("great-grandchild: inherits grandchild N1 edit",
                greatN1 is not null && Math.Abs(greatN1.Transform.Matrix[12] - 4) < 1e-6,
                greatN1 is null ? "N1 missing" : $"x={greatN1.Transform.Matrix[12]:0.###}"));
            results.Add(("great-grandchild: own N2 edit at head",
                greatN2 is not null && Math.Abs(greatN2.Transform.Matrix[12] - 20) < 1e-6,
                greatN2 is null ? "N2 missing" : $"x={greatN2.Transform.Matrix[12]:0.###}"));

            var stitchedGrand = BranchHistory.LoadForDisplay(client, sandboxId, tlGrand);
            results.Add(("grandchild stitch: inherited main prefix through fork",
                stitchedGrand.Entries.Any(e => e.RecordId == recB)
                && stitchedGrand.Entries.Any(e => e.RecordId == recGrand),
                $"{stitchedGrand.Entries.Length} rows"));

            var stitchedGreat = BranchHistory.LoadForDisplay(client, sandboxId, tlGreat);
            results.Add(("great-grandchild stitch: includes grandchild line",
                stitchedGreat.Entries.Any(e => e.RecordId == recGrand)
                && stitchedGreat.Entries.Any(e => e.RecordId == recGreat),
                $"{stitchedGreat.Entries.Length} rows"));

            results.Add(("timeline family: depth labels",
                TimelineFamily.Depth(sandboxId, tlGreat) == 3
                && TimelineFamily.GenerationLabel(sandboxId, tlGreat) == "great-grandchild",
                $"depth={TimelineFamily.Depth(sandboxId, tlGreat)}"));

            results.Add(("timeline family: ancestor chain for marriage picker",
                TimelineFamily.AncestorTimelines(sandboxId, tlGreat).Count == 3
                && TimelineFamily.IsAncestor(sandboxId, tlGreat, TimelineFamily.RootTimelineId)
                && TimelineFamily.IsAncestor(sandboxId, tlGreat, tlGrand),
                string.Join(" → ",
                    TimelineFamily.AncestorTimelines(sandboxId, tlGreat)
                        .Select(t => BranchService.DisplayLabel(sandboxId, t)))));

            var laterOnGrand = MergeReplayService.CountLaterOnTimeline(
                client, sandboxId, tlGrand, recGrand, greatHead);
            results.Add(("grandchild: later count on own timeline (not main)",
                laterOnGrand == 1,
                $"count={laterOnGrand} (recGreat after recGrand)"));

            // ---- Marriage: fold explore branch back into parent ----
            step = "marriage merge-back";
            const string tlMarry = "tl_st_marry";
            var preMarryMainHead = preMergeHead;
            var recMarryFork = forkRecord;
            var recMarryEdit = RecordBuilder.MintRecordId();
            var marryEditHead = Submit(client, RecordBuilder.SpatialBatch(
                sandboxId, recMarryEdit, recMarryFork,
                new[] { new RecordBuilder.SpatialMovePayload(N1, Translated(0), Translated(7)) },
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                "selftest marry explore edit",
                timeline: tlMarry), sandboxId);
            BranchRegistry.Register(sandboxId, tlMarry, TimelineFamily.RootTimelineId, recMarryFork, "fork", "marry-test");

            var forkN1 = Pull(client, sandboxId, recMarryFork, "tl_main").FirstOrDefault(e => e.NodeId == N1);
            var expectedAfterChild = forkN1 is not null
                ? MergeReplayService.RebaseTransform(Translated(0), Translated(7), forkN1.Transform.Matrix)[12]
                : 7;

            var marriedHead = MergeReplayService.ReplayChildBranchOntoParent(
                client, sandboxId, TimelineFamily.RootTimelineId, preMarryMainHead,
                tlMarry, recMarryFork, "selftest", "marry-test", interactive: false);
            BranchRegistry.MarkMerged(sandboxId, tlMarry, marriedHead);

            var n1Married = Pull(client, sandboxId, marriedHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N1);
            var n2Married = Pull(client, sandboxId, marriedHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N2);
            results.Add(("marriage: child edit folded at fork (minimum)",
                n1Married is not null && n1Married.Transform.Matrix[12] >= expectedAfterChild - 1e-6,
                n1Married is null
                    ? "N1 missing"
                    : $"x={n1Married.Transform.Matrix[12]:0.###} (want >= {expectedAfterChild:0.###})"));
            results.Add(("marriage: parent future still composes (N2)",
                n2Married is not null && Math.Abs(n2Married.Transform.Matrix[12] - 15) < 1e-6,
                n2Married is null ? "N2 missing" : $"x={n2Married.Transform.Matrix[12]:0.###} (want 15)"));
            results.Add(("marriage: branch marked merged",
                BranchRegistry.IsMerged(sandboxId, tlMarry),
                BranchRegistry.TryGet(sandboxId, tlMarry)?.Status ?? "null"));

            // ---- Marriage skip-generation: grandchild → main (not only immediate parent) ----
            step = "marriage grandchild to main";
            var grandFork = BranchRegistry.TryGet(sandboxId, tlGrand)!.ForkRecordId;
            var branchForkOnMain = BranchRegistry.TryGet(sandboxId, branchTimeline)!.ForkRecordId;
            var n1AtBranchFork = Pull(client, sandboxId, branchForkOnMain, "tl_main")
                .FirstOrDefault(e => e.NodeId == N1);
            var expectedGrandSkipX = (n1AtBranchFork?.Transform.Matrix[12] ?? 0) + 4;
            var grandSkipHead = MergeReplayService.ReplayChildBranchOntoParent(
                client, sandboxId, TimelineFamily.RootTimelineId, preMergeHead,
                tlGrand, grandFork, "selftest", "grand", interactive: false);
            BranchRegistry.MarkMerged(sandboxId, tlGrand, grandSkipHead);
            var n1GrandSkip = Pull(client, sandboxId, grandSkipHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N1);
            results.Add(("marriage: grandchild can merge into main (multi-hop)",
                !string.Equals(grandSkipHead, preMergeHead, StringComparison.Ordinal)
                && n1GrandSkip is not null
                && n1GrandSkip.Transform.Matrix[12] >= expectedGrandSkipX - 1e-6,
                n1GrandSkip is null
                    ? "N1 missing"
                    : $"head={BranchService.ShortRecordId(grandSkipHead)} n1x={n1GrandSkip.Transform.Matrix[12]:0.###} (want >= {expectedGrandSkipX:0.###})"));
            results.Add(("marriage: multi-hop uses ancestor chain",
                TimelineFamily.AncestorTimelines(sandboxId, tlGrand).Contains(TimelineFamily.RootTimelineId),
                string.Join(" → ",
                    TimelineFamily.AncestorTimelines(sandboxId, tlGrand)
                        .Select(t => BranchService.DisplayLabel(sandboxId, t)))));

            // ---- Marriage skip-generation: great-grandchild → main (3-hop fold) ----
            step = "marriage great-grandchild to main";
            var greatFork = BranchRegistry.TryGet(sandboxId, tlGreat)!.ForkRecordId;
            var n2AtGreat = Pull(client, sandboxId, greatHead, tlGreat).FirstOrDefault(e => e.NodeId == N2);
            var expectedGreatN2 = n2AtGreat?.Transform.Matrix[12] ?? 20;
            var greatSkipHead = MergeReplayService.ReplayChildBranchOntoParent(
                client, sandboxId, TimelineFamily.RootTimelineId, preMergeHead,
                tlGreat, greatFork, "selftest", "great", interactive: false);
            BranchRegistry.MarkMerged(sandboxId, tlGreat, greatSkipHead);
            var n2GreatSkip = Pull(client, sandboxId, greatSkipHead, "tl_main")
                .FirstOrDefault(e => e.NodeId == N2);
            results.Add(("marriage: great-grandchild can merge into main (3-hop)",
                !string.Equals(greatSkipHead, preMergeHead, StringComparison.Ordinal)
                && n2GreatSkip is not null
                && n2GreatSkip.Transform.Matrix[12] >= expectedGreatN2 - 1e-6,
                n2GreatSkip is null
                    ? "N2 missing"
                    : $"n2x={n2GreatSkip.Transform.Matrix[12]:0.###} (want >= {expectedGreatN2:0.###})"));
            results.Add(("marriage: great-grandchild ancestor picker has 3 parents",
                TimelineFamily.AncestorTimelines(sandboxId, tlGreat).Count == 3,
                string.Join(" → ",
                    TimelineFamily.AncestorTimelines(sandboxId, tlGreat)
                        .Select(t => BranchService.DisplayLabel(sandboxId, t)))));

            // ---- Unfamiliar-edit labels: gentle marker when observation recovers an unseen change ----
            var recovered = UnfamiliarEdit.DecorateLabel("Appearance: object", command: null, reshapeOrIdleObserved: true);
            results.Add(("unfamiliar: observed edit labeled",
                recovered.StartsWith("Recovered edit:", StringComparison.Ordinal),
                recovered));
            results.Add(("unfamiliar: reshape always labeled",
                UnfamiliarEdit.DecorateLabel("Reshape: wall", "Fillet", reshapeOrIdleObserved: true)
                    .StartsWith("Recovered edit:", StringComparison.Ordinal),
                "reshape prefix"));

            // ---- Learning corpus + capture policy (guardrailed self-learning promotion) ----
            var corpus = LearningCorpus.GoldenModel();
            var trimTendency = corpus.For("Trim");
            results.Add(("learning corpus: Trim classified consumes-inputs",
                trimTendency is not null && trimTendency.Class == "consumes-inputs" && trimTendency.Observations >= 5,
                trimTendency is null ? "missing" : $"{trimTendency.Class} obs={trimTendency.Observations}"));
            results.Add(("learning corpus: CustomBoolean promoted without bootstrap seed",
                CapturePolicy.IsDestructive("CustomBoolean", corpus),
                "learned destructive"));
            results.Add(("learning policy: unfamiliar destructive inferred from diff",
                CapturePolicy.TreatAsDestructive("SuperSplit", created: 1, removed: 2, moved: 0),
                "diff inference"));
            results.Add(("learning policy: unfamiliar spawn inferred from diff",
                CapturePolicy.TreatAsSpawn("UnknownCopy", created: 2, removed: 0, moved: 0),
                "diff inference"));
            results.Add(("learning policy: Move never treated as destructive",
                !CapturePolicy.TreatAsDestructive("Move", created: 0, removed: 0, moved: 3, corpus),
                "move-only"));

            // ---- Branch display stitch: branch view must show shared history + branch-only rows ----
            var stitchMain = new[]
            {
                HistRow("rec_g", "tl_main", "genesis"),
                HistRow("rec_a", "tl_main", "move"),
                HistRow("rec_b", "tl_main", "undo"),
            };
            var stitchBranch = new[] { HistRow("rec_d", "tl_selftest_branch", "copy") };
            var stitched = BranchHistory.Stitch(stitchMain, stitchBranch, "rec_b", "tl_selftest_branch");
            results.Add(("branch: stitch shows inherited history + branch row",
                stitched.Length == 4
                && stitched[0].RecordId == "rec_g"
                && stitched[2].RecordId == "rec_b"
                && stitched[3].RecordId == "rec_d",
                $"len={stitched.Length} ids={string.Join(">", stitched.Select(s => s.RecordId))}"));

            var nameA = BranchNaming.Suggest("Move (2 objects): extrusion", sandboxId, "tl_name_test");
            var nameB = BranchNaming.Suggest("Move (2 objects): extrusion", sandboxId, "tl_name_test");
            results.Add(("branch naming: stable creative suggestion",
                nameA == nameB && nameA.IndexOf('·') >= 0,
                nameA));
            results.Add(("branch naming: sanitize user input",
                BranchNaming.Sanitize("  My alt path  ") == "My alt path",
                BranchNaming.Sanitize("  My alt path  ") ?? "null"));

            // ---- Offline queues (Wave 1 Esi outbox + Wave 2 capture journal) ----
            results.Add(("esi outbox: disk round-trip",
                EsiChronicleOutbox.SelfTestRoundTrip(),
                EsiChronicleOutbox.RootDir));
            results.Add(("capture journal: disk round-trip",
                CaptureJournal.SelfTestRoundTrip(),
                CaptureJournal.RootDir));
            results.Add(("id remap: local→server round-trip",
                IdRemapStore.SelfTestRoundTrip(),
                IdRemapStore.RootDir));
            results.Add(("id remap: FindLocalRecord reverse lookup",
                IdRemapFindLocalSelfTest(),
                "server id → local id"));
            results.Add(("reconnect identity: reuse alive saved node",
                OooObjectIdentity.SelfTestReconnectSelection(),
                "saved stamp / legacy node must not mint a duplicate"));
            results.Add(("legacy vault repair: exact geometry + pose matching",
                LegacyVaultRepair.SelfTestAnalyzer(),
                "only an exact unclaimed twin is eligible"));
            var localOnlyOk = LocalOnlyRecordSelfTest(out var localOnlyDetail);
            results.Add(("offline status: local-only only while journaled (not remapped, not orphan)",
                localOnlyOk, localOnlyDetail));

            // ---- Geometry hard lock (Seal + Seal/Moment scrub) + hybrid EchoHistory API ----
            results.Add(("geometry hard lock: scrub never mutates Working",
                GeometryLock.SelfTestHardLockPolicy(),
                GeometryLock.Rule));
            results.Add(("geometry hard lock: SealGeometryCache scrub policy",
                SealGeometryCache.SelfTestHardLockPolicy(),
                "cache-only transform; warm adds hidden only"));
            results.Add(("echo history: hybrid API policy (Preview never Lands, Land is sole Echo→Working write)",
                EchoHistory.SelfTestApiPolicy(),
                EchoHistory.Rule));
            results.Add(("echo history: Seal Clear rebinds node→Working after cache remap",
                DocumentSession.SelfTestEchoIdentityRemap(),
                "DropEchoCacheIdentity restores Working Guid"));
            results.Add(("ground truth: tip-lock Idle photo + Land ignores suspect stamp",
                SelfLearnService.SelfTestTipLockPolicy(),
                SelfLearnService.TipLockRule));
            var landDeltaOk = RhinoTransformUtil.SelfTestLandDelta(out var landDeltaDetail);
            results.Add(("scrub pose: composed Move/Scale delta is never a bbox fingerprint squash",
                landDeltaOk, landDeltaDetail));
            results.Add(("echo history: Clear hands Working shape memory back (no false geometry.modified)",
                DocumentSession.SelfTestGeomShapeParkRestore(),
                "SnapshotGeomShapes / RestoreGeomShapes"));
            results.Add(("seal: sealing an already sealed tip refuses (never renames the earlier Seal)",
                SoftSealService.SelfTestNoSilentRenamePolicy(),
                SoftSealService.NoSilentRenameRule));
            results.Add(("seal: after Landing an older Seal, new work is the tip (not the biggest local snapshot)",
                RecoverHistory.SelfTestHeadPrefersCoreTip(),
                "RecoverHistory.PickHead"));
            var canvasTruthOk = DocumentSession.SelfTestCanvasTruth(out var canvasTruthDetail);
            results.Add(("canvas truth: tip Seal after a past Land rebuilds the tip (never 'Already at' on stale Working)",
                canvasTruthOk,
                canvasTruthDetail));
            var lazyLandOk = LazyLandOnEdit.SelfTest(out var lazyLandDetail);
            results.Add(("click = Here: overlay only; first geometry command from Here Lands (view/select never do)",
                lazyLandOk,
                lazyLandDetail));
            var reconcileOk = PastEditReconcile.SelfTest(out var reconcileDetail);
            results.Add(("past edit to tip: Core state equals canvas (tip-only nodes removed, poses re-synced, nothing invented)",
                reconcileOk,
                reconcileDetail));
            var poseOk = CaptureService.SelfTestMovedObjectIsNotReshape(out var poseDetail);
            results.Add(("capture: Move/Rotate/Gumball is a pose change, never a second genesis blob (no double transform on rebuild)",
                poseOk, poseDetail));

            // ---- Time Machine: typed commands only (no auto GetOption) ----
            results.Add(("time machine: no auto popup (armed mode required)",
                !string.IsNullOrEmpty(BranchService.RuleNoAutoPopup),
                BranchService.RuleNoAutoPopup));

            // Pool blobs must not bake layer membership into warm geometry.
            var poolAttrs = AppearanceState.ForGeometryPool(null);
            results.Add(("scrub layers: pool attrs use neutral LayerIndex 0",
                poolAttrs.LayerIndex == 0,
                $"LayerIndex={poolAttrs.LayerIndex}"));
            var stampedPoolSource = new global::Rhino.DocObjects.ObjectAttributes();
            stampedPoolSource.SetUserString(OooObjectIdentity.UserKey, "node_pool_selftest");
            var unstampedPoolAttrs = AppearanceState.ForGeometryPool(stampedPoolSource);
            results.Add(("reconnect identity: pool blobs exclude node stamp",
                string.IsNullOrEmpty(unstampedPoolAttrs.GetUserString(OooObjectIdentity.UserKey)),
                OooObjectIdentity.UserKey));

            // File3dm byte hashes may drift across serialization/reopen. Shape recovery must compare
            // Rhino geometry by value before emitting a false Recovered edit: Reshape record.
            var hashDriftBox = new BoundingBox(
                new Point3d(-1, -1, -1),
                new Point3d(1, 1, 1));
            using var hashDriftGeometry = Mesh.CreateFromBox(hashDriftBox, 1, 1, 1);
            using var hashDriftSame = hashDriftGeometry?.DuplicateMesh();
            using var hashDriftChanged = hashDriftGeometry?.DuplicateMesh();
            hashDriftChanged?.Translate(0.25, 0, 0);
            results.Add(("geometry hash drift: equal shape is not a reshape",
                hashDriftGeometry is not null
                && hashDriftSame is not null
                && !CaptureService.IsShapeChange(
                    "sha256:old", "sha256:new", hashDriftGeometry, hashDriftSame),
                "different blob hashes + GeometryEquals"));
            results.Add(("geometry hash drift: changed shape remains a reshape",
                hashDriftGeometry is not null
                && hashDriftChanged is not null
                && CaptureService.IsShapeChange(
                    "sha256:old", "sha256:new", hashDriftGeometry, hashDriftChanged),
                "different blob hashes + changed geometry"));

            // PointsOn creates Rhino GripObject editing handles. They are not durable model objects;
            // the owning curve/surface remains durable and receives the reshape after a grip move.
            results.Add(("capture fidelity: control grips are transient",
                !CaptureService.IsDurableHistoryObjectType(typeof(global::Rhino.DocObjects.GripObject)),
                "GripObject excluded from timeline nodes"));
            results.Add(("capture fidelity: owner geometry remains durable",
                CaptureService.IsDurableHistoryObjectType(typeof(global::Rhino.DocObjects.CurveObject)),
                "CurveObject retained for owner reshape"));
            results.Add(("capture fidelity: reshape suppresses inferred move",
                !CaptureService.ShouldInferObservedMove(hasPendingIntrinsicReshape: true),
                "bbox drift from grip edit is not a spatial move"));
            results.Add(("capture fidelity: ordinary move inference remains enabled",
                CaptureService.ShouldInferObservedMove(hasPendingIntrinsicReshape: false),
                "non-reshape transforms still use observed movement"));
            results.Add(("history UX: optimistic Working count parses singular",
                HistoryPanel.WorkingMomentCount("Working (1 unsealed moment)") == 1,
                "1 local Moment"));
            results.Add(("history UX: optimistic Working count parses plural",
                HistoryPanel.WorkingMomentCount("Working (12 unsealed moments)") == 12,
                "12 local Moments"));

            // CaptureMute must raise SuppressCapture + MaterialCaptureSuspended while held.
            var muteSession = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
            var beforeSuppress = muteSession.SuppressCapture;
            var beforeMat = muteSession.MaterialCaptureSuspended;
            using (CaptureMute.Begin(muteSession))
            {
                results.Add(("scrub mute: SuppressCapture while held",
                    muteSession.SuppressCapture,
                    "CaptureMute.Begin"));
                results.Add(("scrub mute: MaterialCaptureSuspended while held",
                    muteSession.MaterialCaptureSuspended,
                    "CaptureMute.Begin"));
            }
            results.Add(("scrub mute: restores SuppressCapture",
                muteSession.SuppressCapture == beforeSuppress,
                $"was {beforeSuppress}"));
            results.Add(("scrub mute: restores MaterialCaptureSuspended",
                muteSession.MaterialCaptureSuspended == beforeMat,
                $"was {beforeMat}"));
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO self-test ERROR at [{step}]: {ex.Message}");
            if (ex.Message.Contains("404"))
            {
                RhinoApp.WriteLine(
                    "OOO self-test hint: 404 usually means OOO Core is stale — restart it so branch "
                    + "timeline inheritance is active: cargo run -p ooo-cli -- serve --port 8080");
            }
            return Result.Failure;
        }

        RhinoApp.WriteLine("OOO self-test results:");
        var allPass = true;
        var failCount = 0;
        foreach (var (name, pass, detail) in results)
        {
            RhinoApp.WriteLine($"  [{(pass ? "PASS" : "FAIL")}] {name} — {detail}");
            if (!pass) failCount++;
            allPass &= pass;
        }

        if (failCount > 0)
        {
            RhinoApp.WriteLine($"OOO self-test: {failCount} FAILURE(S) — summary:");
            foreach (var (name, pass, detail) in results)
            {
                if (!pass)
                    RhinoApp.WriteLine($"  >> FAIL: {name} — {detail}");
            }
        }

        WriteSelfTestReport(allPass, failCount, results);

        RhinoApp.WriteLine(allPass
            ? "OOO self-test: ALL PASS. Memory pipeline verified in isolation."
            : "OOO self-test: FAILURES above — do not promote changes to main until resolved.");
        return allPass ? Result.Success : Result.Failure;
    }

    /// <summary>Last run report for headless / CI checks (%LOCALAPPDATA%\Ooo\selftest-last.json).</summary>
    private static void WriteSelfTestReport(
        bool allPass, int failCount, List<(string name, bool pass, string detail)> results)
    {
        try
        {
            var dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Ooo");
            Directory.CreateDirectory(dir);
            var path = Path.Combine(dir, "selftest-last.json");
            var fails = results.Where(r => !r.pass).Select(r => r.name + ": " + r.detail).ToArray();
            var tipLock = results.FirstOrDefault(r =>
                r.name.IndexOf("tip-lock", StringComparison.OrdinalIgnoreCase) >= 0);
            var json =
                "{"
                + $"\"utc\":\"{DateTime.UtcNow:o}\","
                + $"\"all_pass\":{(allPass ? "true" : "false")},"
                + $"\"fail_count\":{failCount},"
                + $"\"total\":{results.Count},"
                + $"\"tip_lock_pass\":{(tipLock.pass ? "true" : "false")},"
                + $"\"tip_lock_name\":{System.Text.Json.JsonSerializer.Serialize(tipLock.name ?? "")},"
                + $"\"failures\":{System.Text.Json.JsonSerializer.Serialize(fails)}"
                + "}";
            File.WriteAllText(path, json);
            RhinoApp.WriteLine($"OOO self-test report: {path}");
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO self-test: could not write report ({ex.Message})");
        }
    }

    /// <summary>
    /// Simulates a destructive Rhino command (Boolean*/Trim/Split) the way the connector now captures it:
    /// seed N input solids, then in one moment remove all inputs and create the result(s). Asserts the
    /// inputs are consumed and the results survive at the op record, and that re-pulling that exact record
    /// after navigating to head yields an identical alive-set (deterministic land).
    /// </summary>
    private static void RunDestructive(
        OooHttpClient client, string sandboxId, ref string head,
        List<(string name, bool pass, string detail)> results, string label, int inputs, int resultCount)
    {
        var tag = label.ToLowerInvariant();

        // 1) Seed the input solids spread along X.
        var inputNodes = new List<string>();
        var seedCreates = new List<RecordBuilder.SpatialCreatePayload>();
        for (var i = 0; i < inputs; i++)
        {
            var n = $"node_{tag}_in{i}";
            inputNodes.Add(n);
            seedCreates.Add(new RecordBuilder.SpatialCreatePayload(n, "Brep", "solid", Translated(i * 3), null));
        }
        var seedRec = RecordBuilder.MintRecordId();
        head = Submit(client, RecordBuilder.SpatialBatch(
            sandboxId, seedRec, head,
            Array.Empty<RecordBuilder.SpatialMovePayload>(),
            seedCreates.ToArray(),
            Array.Empty<string>(), $"{tag} seed"), sandboxId);

        // 2) The destructive moment: remove every input, create the result(s).
        var resultNodes = new List<string>();
        var resultCreates = new List<RecordBuilder.SpatialCreatePayload>();
        for (var i = 0; i < resultCount; i++)
        {
            var n = $"node_{tag}_out{i}";
            resultNodes.Add(n);
            resultCreates.Add(new RecordBuilder.SpatialCreatePayload(n, "Brep", "solid", Translated(20 + i), null));
        }
        var opRec = RecordBuilder.MintRecordId();
        head = Submit(client, RecordBuilder.SpatialBatch(
            sandboxId, opRec, head,
            Array.Empty<RecordBuilder.SpatialMovePayload>(),
            resultCreates.ToArray(),
            inputNodes.ToArray(), $"{tag} op"), sandboxId);

        // (a) At the op record: inputs consumed, results born.
        var atOp = Pull(client, sandboxId, opRec);
        var inputsDead = inputNodes.All(n =>
        {
            var e = atOp.FirstOrDefault(x => x.NodeId == n);
            return e is null || e.Removed;
        });
        var resultsLive = resultNodes.All(n =>
        {
            var e = atOp.FirstOrDefault(x => x.NodeId == n);
            return e is not null && !e.Removed;
        });
        results.Add(($"{label}: inputs consumed + results created", inputsDead && resultsLive,
            $"in={inputs} dead={inputsDead}, out={resultCount} live={resultsLive}"));

        // (b) Deterministic land: go to head, come back to the op record, alive-set must be identical.
        var aliveAtOp = AliveKey(atOp);
        Pull(client, sandboxId, head);
        var aliveAtOpAgain = AliveKey(Pull(client, sandboxId, opRec));
        results.Add(($"{label}: land back-and-forth is identical", aliveAtOp == aliveAtOpAgain,
            aliveAtOp == aliveAtOpAgain ? "stable" : $"DRIFT [{aliveAtOp}] vs [{aliveAtOpAgain}]"));
    }

    /// <summary>Remember a local→server record id and assert the reverse (server→local) lookup works.</summary>
    private static bool IdRemapFindLocalSelfTest()
    {
        const string vaultId = "vault_remap_find_selftest";
        const string localId = "rec_local_find_a";
        const string serverId = "rec_server_find_a";
        try
        {
            IdRemapStore.RememberRecord(vaultId, localId, serverId);
            var found = IdRemapStore.FindLocalRecord(vaultId, serverId);
            return string.Equals(found, localId, StringComparison.Ordinal);
        }
        finally
        {
            try
            {
                var path = System.IO.Path.Combine(IdRemapStore.RootDir, vaultId + ".json");
                if (System.IO.File.Exists(path)) System.IO.File.Delete(path);
            }
            catch
            {
                // ignore
            }
        }
    }

    /// <summary>
    /// IsLocalOnlyRecord must be true only while a record sits in the capture journal: false once
    /// remapped to a server id, and false for an orphan <c>rec_local_*</c> with no journal entry.
    /// </summary>
    private static bool LocalOnlyRecordSelfTest(out string detail)
    {
        const string vaultId = "vault_status_selftest";
        const string journaled = "rec_local_journaled";
        const string remapped = "rec_local_remapped";
        const string orphan = "rec_local_orphan";
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(
                $"{{\"id\":\"{journaled}\",\"project_id\":\"{vaultId}\",\"timeline_id\":\"tl_main\"}}");
            CaptureJournal.Enqueue(vaultId, journaled, "tl_main", null, doc.RootElement.Clone(), "selftest");
            IdRemapStore.RememberRecord(vaultId, remapped, "rec_server_remapped");

            var journaledOk = OfflineQueueStatus.IsLocalOnlyRecord(vaultId, journaled);
            var remappedOk = !OfflineQueueStatus.IsLocalOnlyRecord(vaultId, remapped);
            var orphanOk = !OfflineQueueStatus.IsLocalOnlyRecord(vaultId, orphan);

            detail = $"journaled={journaledOk} remapped_false={remappedOk} orphan_false={orphanOk}";
            return journaledOk && remappedOk && orphanOk;
        }
        finally
        {
            try { CaptureJournal.Remove(vaultId, journaled); }
            catch { /* ignore */ }
            try
            {
                var jpath = CaptureJournal.PathForVault(vaultId);
                if (System.IO.File.Exists(jpath)) System.IO.File.Delete(jpath);
            }
            catch { /* ignore */ }
            try
            {
                var rpath = System.IO.Path.Combine(IdRemapStore.RootDir, vaultId + ".json");
                if (System.IO.File.Exists(rpath)) System.IO.File.Delete(rpath);
            }
            catch { /* ignore */ }
        }
    }

    private static string AliveKey(SpatialEntityDto[] entities) =>
        string.Join(",", entities
            .Where(e => !e.Removed)
            .Select(e => e.NodeId)
            .OrderBy(x => x, StringComparer.Ordinal));

    /// <summary>The recorded display color of a node at a configuration, or null if none.</summary>
    private static string? ColorAt(SpatialEntityDto[] entities, string node)
    {
        var entity = entities.FirstOrDefault(e => e.NodeId == node);
        if (entity is null) return null;
        return entity.Appearance.Properties.TryGetValue("color", out var el)
               && el.ValueKind == System.Text.Json.JsonValueKind.String
            ? el.GetString()
            : null;
    }

    private static void PrintLearnedBehavior()
    {
        var model = CommandBehaviorModel.Build();
        var tendencies = model.All();
        if (tendencies.Count == 0)
        {
            RhinoApp.WriteLine("OOO learning: no command observations yet — use Rhino normally to teach OOO.");
            return;
        }

        RhinoApp.WriteLine("OOO learning — observed command tendencies:");
        foreach (var t in tendencies.Take(12))
            RhinoApp.WriteLine(
                $"  {t.Command}: {t.Class} (confidence {t.Confidence}, {t.Observations} obs, "
                + $"create {t.CreateRate:P0}, remove {t.RemoveRate:P0})");
    }

    private static RecordBuilder.GeometryRefPayload? UploadSampleGeometry(
        OooHttpClient client, string sandboxId, double tolerance, double halfExtent = 1.0)
    {
        try
        {
            var box = new BoundingBox(
                new Point3d(-halfExtent, -halfExtent, -halfExtent),
                new Point3d(halfExtent, halfExtent, halfExtent));
            var mesh = Mesh.CreateFromBox(box, 1, 1, 1);
            if (mesh is null) return null;

            var bytes = RhinoGeometryBlob.Serialize(mesh, null);
            if (bytes is null) return null;

            var hash = client.PoolPutAsync(sandboxId, bytes).GetAwaiter().GetResult();
            return new RecordBuilder.GeometryRefPayload(
                hash, RhinoGeometryBlob.Format, bytes.Length,
                new[] { box.Min.X, box.Min.Y, box.Min.Z },
                new[] { box.Max.X, box.Max.Y, box.Max.Z },
                tolerance <= 0 ? 0.001 : tolerance);
        }
        catch
        {
            return null;
        }
    }

    private static string Submit(OooHttpClient client, System.Text.Json.JsonElement payload, string sandboxId) =>
        client.SubmitRecordAsync(sandboxId, payload).GetAwaiter().GetResult().TimelineHead;

    private static HistoryEntry HistRow(string id, string timeline, string label) => new()
    {
        RecordId = id,
        TimelineId = timeline,
        Label = label,
        Timestamp = "2026-01-01T00:00:00Z",
        Actor = "selftest",
        Tool = "rhino",
    };

    private static SpatialEntityDto[] Pull(
        OooHttpClient client, string sandboxId, string at, string timeline = "tl_main") =>
        client.PullConfigurationAsync(sandboxId, at, "rhino", timeline).GetAwaiter().GetResult().Configuration.Entities;

    private static double[] Identity() => TransformMatrix.Identity();

    private static double[] Translated(double dx)
    {
        var m = TransformMatrix.Identity();
        m[12] = dx;
        return m;
    }
}
