using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Rhino;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>Captured pose + size of a Rhino object for exactness checks between seals.</summary>
internal readonly struct ManualGeometrySnapshot
{
    internal ManualGeometrySnapshot(
        Point3d center,
        Point3d bboxMin,
        Point3d bboxMax,
        double volume,
        double diagonal)
    {
        Center = center;
        BboxMin = bboxMin;
        BboxMax = bboxMax;
        Volume = volume;
        Diagonal = diagonal;
    }

    internal Point3d Center { get; }
    internal Point3d BboxMin { get; }
    internal Point3d BboxMax { get; }
    internal double Volume { get; }
    internal double Diagonal { get; }

    internal static ManualGeometrySnapshot? FromObject(global::Rhino.DocObjects.RhinoObject? obj)
    {
        if (obj?.Geometry is null || obj.IsDeleted) return null;
        var box = obj.Geometry.GetBoundingBox(true);
        if (!box.IsValid) return null;
        var vol = 0.0;
        if (obj.Geometry is Brep brep)
            vol = brep.GetVolume();
        else if (obj.Geometry is Extrusion ext)
            vol = ext.ToBrep()?.GetVolume() ?? 0;
        return new ManualGeometrySnapshot(
            box.Center,
            box.Min,
            box.Max,
            vol,
            box.Diagonal.Length);
    }

    internal string FormatCompact() =>
        $"ctr=({Center.X:0.####},{Center.Y:0.####},{Center.Z:0.####}) "
        + $"diag={Diagonal:0.####} vol={Volume:0.####}";

    internal ManualGeometryCompare Compare(ManualGeometrySnapshot other, double positionTol, double sizeTol)
    {
        var dx = other.Center.X - Center.X;
        var dy = other.Center.Y - Center.Y;
        var dz = other.Center.Z - Center.Z;
        var centerDist = Math.Sqrt(dx * dx + dy * dy + dz * dz);

        var dDiag = Math.Abs(other.Diagonal - Diagonal);
        var dVol = Math.Abs(other.Volume - Volume);
        var volTol = Math.Max(sizeTol, Math.Abs(Volume) * 0.01);

        var centerOk = centerDist <= positionTol;
        var sizeOk = dDiag <= sizeTol;
        var volOk = Volume <= sizeTol && other.Volume <= sizeTol
            || dVol <= volTol;

        var pass = centerOk && sizeOk && volOk;
        var detail = pass
            ? $"exact within tol pos={positionTol:0.#####} size={sizeTol:0.#####}"
            : $"DRIFT centerDist={centerDist:0.#####} (tol {positionTol:0.#####}) "
              + $"dDiag={dDiag:0.#####} (tol {sizeTol:0.#####}) "
              + $"dVol={dVol:0.#####} (tol {volTol:0.#####}) "
              + $"want {FormatCompact()} got {other.FormatCompact()}";

        return new ManualGeometryCompare(pass, centerDist, dDiag, dVol, detail);
    }
}

internal readonly struct ManualGeometryCompare
{
    internal ManualGeometryCompare(
        bool pass,
        double centerDistance,
        double diagonalDelta,
        double volumeDelta,
        string detail)
    {
        Pass = pass;
        CenterDistance = centerDistance;
        DiagonalDelta = diagonalDelta;
        VolumeDelta = volumeDelta;
        Detail = detail;
    }

    internal bool Pass { get; }
    internal double CenterDistance { get; }
    internal double DiagonalDelta { get; }
    internal double VolumeDelta { get; }
    internal string Detail { get; }
}

internal static class ManualSessionGeometry
{
    internal static double PositionTolerance(RhinoDoc doc) =>
        Math.Max(doc.ModelAbsoluteTolerance * 2.0, 1e-4);

    internal static double SizeTolerance(RhinoDoc doc) =>
        Math.Max(doc.ModelAbsoluteTolerance * 4.0, 1e-4);
}
