using System;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Encode/decode Revit element locations as OOO 4×4 matrices.</summary>
public static class RevitLocationUtil
{
    private const double Epsilon = 1e-6;

    /// <summary>
    /// LocationPoint: translation in [12..14]. LocationCurve: start in [12..14], end in [0..2].
    /// </summary>
    public static bool TryGetMatrix(Element element, out double[] matrix)
    {
        matrix = TransformMatrix.Identity();
        var loc = element.Location;
        if (loc is LocationPoint lp)
        {
            ApplyPoint(matrix, lp.Point);
            return true;
        }

        if (loc is LocationCurve lc)
        {
            ApplyCurve(matrix, lc.Curve);
            return true;
        }

        return false;
    }

    public static bool MatricesEqual(double[] a, double[] b) =>
        TransformMatrix.Equals(a, b, Epsilon);

    public static bool TryApplyMatrix(Element element, double[] matrix, Document doc)
    {
        var loc = element.Location;
        if (loc is LocationPoint lp)
        {
            var target = ReadPoint(matrix);
            if (PointsEqual(lp.Point, target)) return false;
            lp.Point = target;
            return true;
        }

        if (loc is LocationCurve lc)
        {
            var start = ReadPoint(matrix);
            var end = ReadCurveEnd(matrix);
            var curve = lc.Curve;
            var currentStart = curve.GetEndPoint(0);
            var currentEnd = curve.GetEndPoint(1);
            if (PointsEqual(currentStart, start) && PointsEqual(currentEnd, end))
                return false;

            var line = Line.CreateBound(start, end);
            lc.Curve = line;
            return true;
        }

        return false;
    }

    public static string ElementLabel(Element element) =>
        string.IsNullOrWhiteSpace(element.Name)
            ? element.Category?.Name ?? element.Id.ToString()
            : element.Name;

    private static void ApplyPoint(double[] matrix, XYZ point)
    {
        matrix[12] = point.X;
        matrix[13] = point.Y;
        matrix[14] = point.Z;
    }

    private static void ApplyCurve(double[] matrix, Curve curve)
    {
        var start = curve.GetEndPoint(0);
        var end = curve.GetEndPoint(1);
        ApplyPoint(matrix, start);
        matrix[0] = end.X;
        matrix[1] = end.Y;
        matrix[2] = end.Z;
    }

    private static XYZ ReadPoint(double[] matrix) =>
        new(matrix[12], matrix[13], matrix[14]);

    private static XYZ ReadCurveEnd(double[] matrix) =>
        new(matrix[0], matrix[1], matrix[2]);

    private static bool PointsEqual(XYZ a, XYZ b) =>
        a.DistanceTo(b) <= Epsilon;
}
