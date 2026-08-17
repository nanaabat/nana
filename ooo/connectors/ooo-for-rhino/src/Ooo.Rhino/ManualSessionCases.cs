using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.Geometry;

namespace Ooo.Rhino;

internal static class ManualSessionCases
{
    internal delegate IEnumerable<ManualCaseResult> CaseRunner(ManualSessionTestHarness h);

    internal static IReadOnlyList<(string Id, string Title, CaseRunner Run)> All { get; } =
        new (string, string, CaseRunner)[]
        {
            ("tower_rotate", "Cylinder + box tower, rotate, Land back exact", TowerRotate),
            ("boolean_cut", "Box minus cylinder hole, move, Land restores cut", BooleanCut),
            ("three_solids", "Sphere / cone / torus: 3 seals, Land each exact", ThreeSolids),
            ("copy_scale", "Copy a box, scale the copy, two seals exact", CopyScale),
            ("torus_orbit", "Torus rotated 3 times, Land each named seal", TorusOrbit),
            ("reshape_to_cone", "Box sealed, replaced by cone, Land restores box", ReshapeToCone),
            ("moments_mixed", "Cylinder then sphere then move: History grows", MomentsMixed),
            ("two_named_seals", "Cone then torus: two named seals on different tips", TwoNamedSeals),
        };

    private static bool NeedLand(out ManualCaseResult skip)
    {
        if (OooRhinoFeature.LandEnabled)
        {
            skip = default;
            return false;
        }
        skip = Result("skipped (Land off)", true, "set OOO_MVP1B=1");
        return true;
    }

    private static IEnumerable<ManualCaseResult> TowerRotate(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var origin = new Point3d(0, 0, 0);
        var cyl = h.AddCylinder(origin, radius: 3, height: 12, name: "Tower column");
        var cap = h.AddBox(new Point3d(-4, -4, 12), size: 8, name: "Tower cap");
        yield return Result("tower: cylinder", cyl.HasValue, ShortGuid(cyl));
        yield return Result("tower: cap box", cap.HasValue, ShortGuid(cap));
        if (cyl is null || cap is null) yield break;

        h.FlushJournal();
        var goldCyl = h.Snapshot(cyl.Value);
        var goldCap = h.Snapshot(cap.Value);
        if (!h.SealTip("Tower upright", out var seal) || string.IsNullOrEmpty(seal))
        {
            yield return Result("tower: seal", false, "TrySeal failed");
            yield break;
        }

        h.RotateObject(cyl.Value, origin, Vector3d.ZAxis, 35);
        h.RotateObject(cap.Value, origin, Vector3d.ZAxis, 35);
        yield return Result("tower: rotated away", true, "35 deg");

        var land = h.LandTo(seal!);
        yield return Result("tower: Land ok", land.Ok, land.Error ?? "ok");
        yield return h.AssertGeometryExact("tower: column exact at seal", goldCyl, h.Snapshot(cyl.Value), seal, "Tower upright");
        yield return h.AssertGeometryExact("tower: cap exact at seal", goldCap, h.Snapshot(cap.Value), seal, "Tower upright");
    }

    private static IEnumerable<ManualCaseResult> BooleanCut(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var block = h.AddBox(new Point3d(40, 0, 0), size: 10, name: "Cut block");
        var drill = h.AddCylinder(new Point3d(45, 5, -2), radius: 2.2, height: 14, name: "Drill");
        yield return Result("cut: block", block.HasValue, ShortGuid(block));
        yield return Result("cut: drill", drill.HasValue, ShortGuid(drill));
        if (block is null || drill is null) yield break;

        var cut = h.BooleanDifference(block.Value, drill.Value, name: "Block with hole");
        yield return Result("cut: boolean difference", cut.HasValue, ShortGuid(cut));
        if (cut is null) yield break;

        h.FlushJournal();
        var golden = h.Snapshot(cut.Value);
        if (!h.SealTip("Pierced block", out var seal) || string.IsNullOrEmpty(seal))
        {
            yield return Result("cut: seal", false, "TrySeal failed");
            yield break;
        }

        h.MoveObject(cut.Value, new Vector3d(0, 18, 0));
        var land = h.LandTo(seal!);
        yield return Result("cut: Land ok", land.Ok, land.Error ?? "ok");
        yield return h.AssertGeometryExact(
            "cut: hole + pose exact at seal",
            golden,
            h.Snapshot(cut.Value),
            seal,
            "Pierced block");
    }

    private static IEnumerable<ManualCaseResult> ThreeSolids(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var sphere = h.AddSphere(new Point3d(80, 0, 4), radius: 4, name: "Red sphere");
        var cone = h.AddCone(new Point3d(92, 0, 0), radius: 3.5, height: 10, name: "Blue cone");
        var torus = h.AddTorus(new Point3d(108, 0, 3), major: 5, minor: 1.4, name: "Ring");
        yield return Result("trio: sphere", sphere.HasValue, ShortGuid(sphere));
        yield return Result("trio: cone", cone.HasValue, ShortGuid(cone));
        yield return Result("trio: torus", torus.HasValue, ShortGuid(torus));
        if (sphere is null || cone is null || torus is null) yield break;

        var goldens = new List<(string Name, string RecordId, Guid Id, ManualGeometrySnapshot Snap)>();

        if (!h.SealTip("Trio laid out", out var s1) || string.IsNullOrEmpty(s1))
        {
            yield return Result("trio: seal 1", false, "fail");
            yield break;
        }
        var snap1s = h.Snapshot(sphere.Value);
        if (snap1s is not null)
            goldens.Add(("Trio laid out", s1!, sphere.Value, snap1s.Value));

        h.MoveObject(sphere.Value, new Vector3d(0, 12, 0));
        if (!h.SealTip("Sphere stepped aside", out var s2) || string.IsNullOrEmpty(s2))
        {
            yield return Result("trio: seal 2", false, "fail");
            yield break;
        }
        var snap2s = h.Snapshot(sphere.Value);
        if (snap2s is not null)
            goldens.Add(("Sphere stepped aside", s2!, sphere.Value, snap2s.Value));

        h.RotateObject(cone.Value, new Point3d(92, 0, 0), Vector3d.ZAxis, 50);
        if (!h.SealTip("Cone twisted", out var s3) || string.IsNullOrEmpty(s3))
        {
            yield return Result("trio: seal 3", false, "fail");
            yield break;
        }
        var snap3c = h.Snapshot(cone.Value);
        if (snap3c is not null)
            goldens.Add(("Cone twisted", s3!, cone.Value, snap3c.Value));

        yield return Result("trio: 3 named seals", goldens.Count >= 3, $"n={goldens.Count}");

        // Visit out of order: last, first, middle
        foreach (var g in new[] { goldens[2], goldens[0], goldens[1] })
        {
            var land = h.LandTo(g.RecordId);
            yield return Result($"trio: Land {g.Name}", land.Ok, land.Error ?? "ok");
            yield return h.AssertGeometryExact(
                $"trio: exact at {g.Name}",
                g.Snap,
                h.Snapshot(g.Id),
                g.RecordId,
                g.Name);
        }
    }

    private static IEnumerable<ManualCaseResult> CopyScale(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var src = h.AddBox(new Point3d(140, 0, 0), size: 5, name: "Original block");
        yield return Result("copy: original", src.HasValue, ShortGuid(src));
        if (src is null) yield break;

        var copy = h.CopyObject(src.Value, new Vector3d(14, 0, 0), name: "Scaled twin");
        yield return Result("copy: duplicate", copy.HasValue, ShortGuid(copy));
        if (copy is null) yield break;

        var goldSrc = h.Snapshot(src.Value);
        if (!h.SealTip("Pair before scale", out var sealA) || string.IsNullOrEmpty(sealA))
        {
            yield return Result("copy: seal A", false, "fail");
            yield break;
        }

        h.ScaleObject(copy.Value, h.ObjectCenter(copy.Value) ?? Point3d.Origin, 1.6);
        var goldCopy = h.Snapshot(copy.Value);
        if (!h.SealTip("Twin enlarged", out var sealB) || string.IsNullOrEmpty(sealB))
        {
            yield return Result("copy: seal B", false, "fail");
            yield break;
        }

        var landB = h.LandTo(sealB!);
        yield return Result("copy: Land enlarged", landB.Ok, landB.Error ?? "ok");
        yield return h.AssertGeometryExact("copy: twin size at seal B", goldCopy, h.Snapshot(copy.Value), sealB, "Twin enlarged");

        var landA = h.LandTo(sealA!);
        yield return Result("copy: Land pair", landA.Ok, landA.Error ?? "ok");
        yield return h.AssertGeometryExact("copy: original at seal A", goldSrc, h.Snapshot(src.Value), sealA, "Pair before scale");
    }

    private static IEnumerable<ManualCaseResult> TorusOrbit(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var pivot = new Point3d(190, 0, 4);
        var ring = h.AddTorus(pivot, major: 6, minor: 1.6, name: "Orbit ring");
        yield return Result("orbit: torus", ring.HasValue, ShortGuid(ring));
        if (ring is null) yield break;

        var stops = new (string Name, double Deg)[]
        {
            ("Orbit 0", 0),
            ("Orbit 40", 40),
            ("Orbit 110", 70),
        };

        var goldens = new List<(string Name, string RecordId, ManualGeometrySnapshot Snap)>();
        foreach (var stop in stops)
        {
            if (stop.Deg != 0)
                h.RotateObject(ring.Value, pivot, Vector3d.ZAxis, stop.Deg);
            var snap = h.Snapshot(ring.Value);
            if (!h.SealTip(stop.Name, out var id) || string.IsNullOrEmpty(id) || snap is null)
            {
                yield return Result($"orbit: seal {stop.Name}", false, "fail");
                yield break;
            }
            goldens.Add((stop.Name, id!, snap.Value));
        }

        for (var i = goldens.Count - 1; i >= 0; i--)
        {
            var g = goldens[i];
            var land = h.LandTo(g.RecordId);
            yield return Result($"orbit: Land {g.Name}", land.Ok, land.Error ?? "ok");
            yield return h.AssertGeometryExact(
                $"orbit: exact at {g.Name}",
                g.Snap,
                h.Snapshot(ring.Value),
                g.RecordId,
                g.Name);
        }
    }

    private static IEnumerable<ManualCaseResult> ReshapeToCone(ManualSessionTestHarness h)
    {
        if (NeedLand(out var skip)) { yield return skip; yield break; }

        var id = h.AddBox(new Point3d(220, 0, 0), size: 6, name: "Block before cone");
        yield return Result("reshape: box", id.HasValue, ShortGuid(id));
        if (id is null) yield break;

        var atSeal = h.Snapshot(id.Value);
        if (!h.SealTip("Still a box", out var sealedId) || string.IsNullOrEmpty(sealedId))
        {
            yield return Result("reshape: seal", false, "fail");
            yield break;
        }

        var replaced = h.ReplaceWithCone(id.Value, radius: 5, height: 14);
        yield return Result("reshape: became cone", replaced, replaced ? "ok" : "fail");
        var after = h.Snapshot(id.Value);
        yield return Result(
            "reshape: volume changed",
            atSeal is not null && after is not null
                && Math.Abs(after.Value.Volume - atSeal.Value.Volume) > h.SizeTolerance,
            $"boxVol={atSeal?.Volume:0.###} coneVol={after?.Volume:0.###}");

        var land = h.LandTo(sealedId!);
        yield return Result("reshape: Land ok", land.Ok, land.Error ?? "ok");
        yield return h.AssertGeometryExact(
            "reshape: Land restores box not cone",
            atSeal,
            h.Snapshot(id.Value),
            sealedId,
            "Still a box");
    }

    private static IEnumerable<ManualCaseResult> MomentsMixed(ManualSessionTestHarness h)
    {
        var before = h.LoadHistory().Entries.Length;
        var cyl = h.AddCylinder(new Point3d(250, 0, 0), radius: 2, height: 8, name: "Moment column");
        yield return Result("mixed: cylinder created", cyl.HasValue, ShortGuid(cyl));
        if (cyl is null) yield break;

        var sph = h.AddSphere(new Point3d(258, 0, 3), radius: 2.5, name: "Moment ball");
        yield return Result("mixed: sphere created", sph.HasValue, ShortGuid(sph));
        if (sph is null) yield break;

        h.MoveObject(sph.Value, new Vector3d(0, 8, 0));
        h.RotateObject(cyl.Value, new Point3d(250, 0, 0), Vector3d.ZAxis, 25);

        var history = h.LoadHistory();
        yield return Result(
            "mixed: History grew by several moments",
            history.Entries.Length >= before + 3,
            $"before={before} after={history.Entries.Length}");
        yield return Result(
            "mixed: tip set",
            !string.IsNullOrEmpty(history.TimelineHead),
            Short(history.TimelineHead));
    }

    private static IEnumerable<ManualCaseResult> TwoNamedSeals(ManualSessionTestHarness h)
    {
        if (!OooRhinoFeature.LandEnabled && !OooRhinoFeature.ForwardEnabled)
        {
            yield return Result("named: skipped (Land off)", true, "skip");
            yield break;
        }

        var cone = h.AddCone(new Point3d(280, 0, 0), radius: 4, height: 9, name: "Named cone");
        yield return Result("named: cone", cone.HasValue, ShortGuid(cone));
        if (cone is null) yield break;

        if (!h.SealTip("Cone resting", out var seal1) || string.IsNullOrEmpty(seal1))
        {
            yield return Result("named: first seal", false, "fail");
            yield break;
        }

        var torus = h.AddTorus(new Point3d(292, 0, 3), major: 4, minor: 1.1, name: "Named ring");
        yield return Result("named: torus", torus.HasValue, ShortGuid(torus));
        if (torus is null) yield break;

        if (!h.SealTip("Ring added", out var seal2) || string.IsNullOrEmpty(seal2))
        {
            yield return Result("named: second seal", false, "fail");
            yield break;
        }

        yield return Result(
            "named: distinct tips",
            !string.Equals(seal1, seal2, StringComparison.Ordinal),
            $"{Short(seal1)} vs {Short(seal2)}");

        var names = h.Seals().Select(s => s.Name).ToHashSet(StringComparer.Ordinal);
        yield return Result(
            "named: both in SealStore",
            names.Contains("Cone resting") && names.Contains("Ring added"),
            $"seals={h.Seals().Count}");
    }

    private static ManualCaseResult Result(string name, bool pass, string detail) =>
        ManualCaseResult.General(name, pass, detail);

    private static string Short(string? id)
    {
        if (string.IsNullOrEmpty(id)) return "null";
        return id!.Length <= 12 ? id : id.Substring(0, 12);
    }

    private static string ShortGuid(Guid? id)
    {
        if (id is null || id == Guid.Empty) return "null";
        var s = id.Value.ToString("N");
        return s.Length <= 8 ? s : s.Substring(0, 8);
    }
}
