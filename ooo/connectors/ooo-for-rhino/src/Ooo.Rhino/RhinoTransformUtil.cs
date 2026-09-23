using System;
using Ooo.Client;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

internal static class RhinoTransformUtil
{
    public static double[] ToMatrix(Transform xf) =>
    [
        xf.M00, xf.M01, xf.M02, xf.M03,
        xf.M10, xf.M11, xf.M12, xf.M13,
        xf.M20, xf.M21, xf.M22, xf.M23,
        xf.M30, xf.M31, xf.M32, xf.M33,
    ];

    public static Transform ObjectWorldTransform(RhinoObject obj)
    {
        if (obj is InstanceObject inst)
            return inst.InstanceXform;

        if (obj.GetDynamicTransform(out var xf))
            return xf;

        return Transform.Identity;
    }

    public static double[] ObjectWorldMatrix(RhinoObject obj) => ToMatrix(ObjectWorldTransform(obj));

    /// <summary>Bbox-based fingerprint for moved / rotated / scaled geometry.</summary>
    public static double[] ObjectFingerprint(RhinoObject obj)
    {
        if (obj is InstanceObject inst)
            return ToMatrix(inst.InstanceXform);

        if (obj.GetDynamicTransform(out var xf))
            return ToMatrix(xf);

        var bbox = obj.Geometry.GetBoundingBox(true);
        if (!bbox.IsValid)
            return ToMatrix(Transform.Identity);

        var diag = bbox.Max - bbox.Min;
        var xf2 = Transform.Identity;
        xf2.M00 = diag.X;
        xf2.M11 = diag.Y;
        xf2.M22 = diag.Z;
        xf2.M03 = bbox.Center.X;
        xf2.M13 = bbox.Center.Y;
        xf2.M23 = bbox.Center.Z;
        return ToMatrix(xf2);
    }

    public static Transform FromMatrix(double[] m)
    {
        if (m.Length != 16)
            throw new ArgumentException("Expected 16 matrix elements", nameof(m));
        return new Transform
        {
            M00 = m[0], M01 = m[1], M02 = m[2], M03 = m[3],
            M10 = m[4], M11 = m[5], M12 = m[6], M13 = m[7],
            M20 = m[8], M21 = m[9], M22 = m[10], M23 = m[11],
            M30 = m[12], M31 = m[13], M32 = m[14], M33 = m[15],
        };
    }

    public static bool IsIdentityTransform(Transform xf, double tolerance = 1e-9)
    {
        return TransformMatrix.Equals(ToMatrix(xf), TransformMatrix.Identity(), tolerance);
    }

    /// <summary>World matrix used for land deltas (Rhino xform or session when geometry is baked).</summary>
    public static Transform EffectiveWorldTransform(RhinoObject obj, double[] sessionMatrix)
    {
        var actual = ObjectWorldTransform(obj);
        if (!IsIdentityTransform(actual))
            return actual;

        if (sessionMatrix is { Length: 16 })
            return FromMatrix(sessionMatrix);

        return Transform.Identity;
    }

    public static bool NeedsGeometryLand(RhinoObject obj)
    {
        if (obj is InstanceObject) return false;
        return !obj.GetDynamicTransform(out var xf) || IsIdentityTransform(xf);
    }

    /// <summary>Delta transform: current world → target world.</summary>
    public static Transform DeltaToTarget(Transform currentWorld, Transform targetWorld)
    {
        if (!currentWorld.TryGetInverse(out var inv))
            return Transform.Unset;
        return targetWorld * inv;
    }

    /// <summary>
    /// Build a land delta from bbox fingerprint semantics (legacy records).
    /// </summary>
    public static Transform LandDeltaFromFingerprint(RhinoObject obj, double[] targetMatrix)
    {
        if (targetMatrix is not { Length: 16 })
            return Transform.Unset;

        if (obj is InstanceObject inst)
        {
            var target = FromMatrix(targetMatrix);
            return DeltaToTarget(inst.InstanceXform, target);
        }

        var bbox = obj.Geometry.GetBoundingBox(true);
        if (!bbox.IsValid)
            return Transform.Unset;

        const double eps = 1e-9;
        var targetCenter = new Point3d(targetMatrix[3], targetMatrix[7], targetMatrix[11]);
        var currentCenter = bbox.Center;
        var currentDiag = bbox.Max - bbox.Min;
        var targetDiag = new Vector3d(
            Math.Max(targetMatrix[0], eps),
            Math.Max(targetMatrix[5], eps),
            Math.Max(targetMatrix[10], eps));

        var sx = targetDiag.X / Math.Max(currentDiag.X, eps);
        var sy = targetDiag.Y / Math.Max(currentDiag.Y, eps);
        var sz = targetDiag.Z / Math.Max(currentDiag.Z, eps);

        Transform delta = Transform.Identity;

        if (Math.Abs(sx - 1.0) > eps || Math.Abs(sy - 1.0) > eps || Math.Abs(sz - 1.0) > eps)
        {
            var plane = new Plane(currentCenter, Vector3d.XAxis, Vector3d.YAxis);
            delta = Transform.Scale(plane, sx, sy, sz);
        }

        var translation = targetCenter - currentCenter;
        if (!translation.IsZero)
            delta = Transform.Translation(translation) * delta;

        return delta.IsValid ? delta : Transform.Unset;
    }

    public static bool FingerprintMatches(RhinoObject obj, double[] targetMatrix, double tolerance = 1e-6)
    {
        if (targetMatrix is not { Length: 16 }) return false;
        return TransformMatrix.Equals(ObjectFingerprint(obj), targetMatrix, tolerance);
    }

    /// <summary>
    /// Delta between two logical (composed) matrices: current world → target world.
    /// Session / ground-truth matrices are always composed transforms, never bbox fingerprints.
    /// The old "looks like a legacy fingerprint" sniff (all off-diagonals zero) matched identity,
    /// every pure Move and every axis-aligned Scale, and then read the translation column as a
    /// bbox center and the diagonal as a bbox size. That squashed scrubbed Moments into unit cubes
    /// at the wrong spot. Never route composed matrices through <see cref="LandDeltaFromFingerprint"/>.
    /// </summary>
    public static Transform LandDelta(double[] currentMatrix, double[] targetMatrix)
    {
        if (currentMatrix is not { Length: 16 } || targetMatrix is not { Length: 16 })
            return Transform.Unset;
        return DeltaToTarget(FromMatrix(currentMatrix), FromMatrix(targetMatrix));
    }

    public static Transform LandDeltaFromSession(double[] currentMatrix, double[] targetMatrix, RhinoObject obj)
    {
        if (targetMatrix is not { Length: 16 })
            return Transform.Unset;
        var current = EffectiveWorldTransform(obj, currentMatrix);
        return DeltaToTarget(current, FromMatrix(targetMatrix));
    }

    /// <summary>
    /// Pure-math regression guard for OooSelfTest: a composed Move must produce a pure translation
    /// delta, and identity → identity must be identity (no fingerprint squash).
    /// </summary>
    public static bool SelfTestLandDelta(out string detail)
    {
        detail = "";
        var identity = TransformMatrix.Identity();
        var moved20 = ToMatrix(Transform.Translation(20, 0, 0));
        var moved5 = ToMatrix(Transform.Translation(5, 0, 0));
        var scaled = ToMatrix(Transform.Scale(Point3d.Origin, 2.0));

        var a = LandDelta(identity, moved20);
        var expectA = Transform.Translation(20, 0, 0);
        if (!a.IsValid || !TransformMatrix.Equals(ToMatrix(a), ToMatrix(expectA), 1e-9))
        {
            detail = "identity→(20,0,0) is not a pure translation";
            return false;
        }

        var b = LandDelta(moved5, moved20);
        var expectB = Transform.Translation(15, 0, 0);
        if (!b.IsValid || !TransformMatrix.Equals(ToMatrix(b), ToMatrix(expectB), 1e-9))
        {
            detail = "(5,0,0)→(20,0,0) is not (15,0,0)";
            return false;
        }

        var c = LandDelta(identity, identity);
        if (!c.IsValid || !IsIdentityTransform(c))
        {
            detail = "identity→identity is not identity";
            return false;
        }

        // Axis-aligned scale used to be sniffed as a legacy bbox fingerprint.
        var d = LandDelta(identity, scaled);
        if (!d.IsValid || !TransformMatrix.Equals(ToMatrix(d), scaled, 1e-9))
        {
            detail = "identity→uniform scale is not that scale";
            return false;
        }

        // A 10x5x3 box at (100,0,0) must stay 10x5x3 after a (20,0,0) delta (was 1x1x1 at (20,0,0)).
        var box = new Box(
            Plane.WorldXY,
            new Interval(95, 105),
            new Interval(-2.5, 2.5),
            new Interval(0, 3));
        var brep = box.ToBrep();
        if (brep is null)
        {
            detail = "box brep null";
            return false;
        }
        brep.Transform(a);
        var bb = brep.GetBoundingBox(true);
        var size = bb.Max - bb.Min;
        if (Math.Abs(size.X - 10) > 1e-6 || Math.Abs(size.Y - 5) > 1e-6 || Math.Abs(size.Z - 3) > 1e-6
            || Math.Abs(bb.Center.X - 120) > 1e-6)
        {
            detail = $"box after delta: size=({size.X:0.###},{size.Y:0.###},{size.Z:0.###}) center.x={bb.Center.X:0.###}";
            return false;
        }

        detail = "Move/Scale deltas are composed transforms; no bbox squash";
        return true;
    }
}
