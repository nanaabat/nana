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

    /// <summary>Legacy capture stored bbox data in matrix slots; composed transforms use off-diagonal terms.</summary>
    public static bool IsLegacyFingerprintMatrix(double[] m)
    {
        if (m is not { Length: 16 }) return false;
        const double eps = 1e-6;
        return Math.Abs(m[1]) < eps && Math.Abs(m[2]) < eps && Math.Abs(m[4]) < eps
            && Math.Abs(m[6]) < eps && Math.Abs(m[8]) < eps && Math.Abs(m[9]) < eps
            && Math.Abs(m[12]) < eps && Math.Abs(m[13]) < eps && Math.Abs(m[14]) < eps
            && Math.Abs(m[15] - 1.0) < eps;
    }

    public static Transform LandDeltaFromSession(double[] currentMatrix, double[] targetMatrix, RhinoObject obj)
    {
        if (IsLegacyFingerprintMatrix(targetMatrix) || IsLegacyFingerprintMatrix(currentMatrix))
            return LandDeltaFromFingerprint(obj, targetMatrix);

        var current = EffectiveWorldTransform(obj, currentMatrix);
        return DeltaToTarget(current, FromMatrix(targetMatrix));
    }
}
