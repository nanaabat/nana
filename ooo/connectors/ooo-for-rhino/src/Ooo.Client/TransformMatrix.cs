using System;
using System.Globalization;

namespace Ooo.Client;

/// <summary>OOO row-major 4×4 transform (matches schemas/common.json).</summary>
public static class TransformMatrix
{
    public static double[] Identity() =>
    [
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
    ];

    public static bool Equals(double[] a, double[] b, double tolerance = 1e-9)
    {
        if (a.Length != 16 || b.Length != 16) return false;
        for (var i = 0; i < 16; i++)
        {
            if (Math.Abs(a[i] - b[i]) > tolerance) return false;
        }
        return true;
    }

    public static string Format(double[] m) =>
        string.Join(", ", Array.ConvertAll(m, v => v.ToString("G", CultureInfo.InvariantCulture)));
}
