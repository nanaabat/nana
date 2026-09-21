using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Firewalled Mist smoke: presence, live session, ops (spatial/geometry/node), WS-ready poll.
/// Uses a sandbox Core project only; does not touch the active document vault.
/// </summary>
[Guid("F6A7B8C9-D0E1-4F2A-9B3C-4D5E6F708192")]
[CommandStyle(Style.Hidden)]
public class OooMistSelfTestCommand : Command
{
    public override string EnglishName => "OooMistSelfTest";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var client = OooRhinoPlugin.Instance.Client;
        if (client is null)
        {
            RhinoApp.WriteLine("OOO: client not initialized.");
            return Result.Failure;
        }

        var sandboxId = SandboxGuard.NewSandboxId();
        if (!SandboxGuard.IsSandbox(sandboxId))
        {
            RhinoApp.WriteLine("Mist self-test ABORTED: sandbox id failed firewall.");
            return Result.Failure;
        }

        RhinoApp.WriteLine($"Mist self-test: sandbox {sandboxId}");
        var results = new List<(string name, bool pass, string detail)>();
        string? liveId = null;
        const string documentId = "primary";

        try
        {
            client.CreateProjectAsync("ooo-mist-selftest", sandboxId).GetAwaiter().GetResult();

            client.PostPresenceAsync(sandboxId, "mist-tester", documentId, "tl_main", "editing")
                .GetAwaiter().GetResult();
            var presence = client.GetPresenceAsync(sandboxId).GetAwaiter().GetResult();
            results.Add(("presence heartbeat", presence.Peers?.Length > 0, $"peers={presence.Peers?.Length ?? 0}"));

            var live = client.CreateLiveAsync(sandboxId, documentId, asMutator: true)
                .GetAwaiter().GetResult();
            liveId = live.SessionId;
            results.Add(("create live mutator", !string.IsNullOrEmpty(liveId), liveId ?? "none"));

            var open = client.GetOpenLiveAsync(sandboxId, documentId).GetAwaiter().GetResult();
            results.Add(("get open live", open?.SessionId == liveId, open?.SessionId ?? "null"));

            // Observer join (second seat as observer with same sandbox user may upgrade/demote - use observer)
            // Single user: claim already mutator. Post a spatial op.
            var mesh = Mesh.CreateFromBox(new BoundingBox(Point3d.Origin, new Point3d(1, 1, 1)), 1, 1, 1);
            var bytes = RhinoGeometryBlob.Serialize(mesh, null);
            if (bytes is null || bytes.Length == 0)
            {
                results.Add(("pool geometry", false, "serialize failed"));
            }
            else
            {
                var hash = client.PoolPutAsync(sandboxId, bytes).GetAwaiter().GetResult();
                results.Add(("pool put", !string.IsNullOrEmpty(hash), hash ?? ""));

                var ops = new[]
                {
                    new MistOpDto
                    {
                        UserId = "mist-tester",
                        ClientClock = 1,
                        NodeId = "node_mist_box",
                        Channel = "node.add",
                        Payload = new Dictionary<string, object>
                        {
                            ["content_hash"] = hash!,
                            ["matrix"] = TransformMatrix.Identity(),
                        },
                    },
                    new MistOpDto
                    {
                        UserId = "mist-tester",
                        ClientClock = 2,
                        NodeId = "node_mist_box",
                        Channel = "spatial.set",
                        Payload = new Dictionary<string, object>
                        {
                            ["matrix"] = TransformMatrix.Identity(),
                        },
                    },
                };
                var posted = client.PostLiveOpsAsync(sandboxId, documentId, liveId!, ops)
                    .GetAwaiter().GetResult();
                var count = posted.Ops?.Length ?? 0;
                results.Add(("post live ops", count >= 2, $"ops={count}"));

                var polled = client.GetLiveOpsAsync(sandboxId, documentId, liveId!, since: 0)
                    .GetAwaiter().GetResult();
                results.Add(("poll live ops", (polled.Ops?.Length ?? 0) >= 2, $"ops={polled.Ops?.Length ?? 0}"));
            }

            client.LeaveLiveAsync(sandboxId, documentId, liveId!, endSession: true)
                .GetAwaiter().GetResult();
            liveId = null;
            var gone = client.GetOpenLiveAsync(sandboxId, documentId).GetAwaiter().GetResult();
            results.Add(("end live clears open", gone is null, gone?.SessionId ?? "none"));
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"Mist self-test ERROR: {ex.Message}");
            if (!string.IsNullOrEmpty(liveId))
            {
                try
                {
                    client.LeaveLiveAsync(sandboxId, documentId, liveId!, endSession: true)
                        .GetAwaiter().GetResult();
                }
                catch { /* ignore */ }
            }
            results.Add(("exception", false, ex.Message));
        }

        var pass = results.Count(r => r.pass);
        var fail = results.Count(r => !r.pass);
        foreach (var r in results)
            RhinoApp.WriteLine($"  {(r.pass ? "PASS" : "FAIL")} {r.name} - {r.detail}");
        RhinoApp.WriteLine($"Mist self-test done: {pass} pass, {fail} fail.");
        return fail == 0 ? Result.Success : Result.Failure;
    }
}
