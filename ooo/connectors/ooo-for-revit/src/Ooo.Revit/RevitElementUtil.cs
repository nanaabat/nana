using System;
using System.Collections.Generic;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Which Revit elements and anchors OOO tracks for capture.</summary>
internal static class RevitElementUtil
{
    private static readonly HashSet<long> AnnotationCategories = new()
    {
        (long)BuiltInCategory.OST_Dimensions,
        (long)BuiltInCategory.OST_TextNotes,
        (long)BuiltInCategory.OST_GenericAnnotation,
    };

    public static bool IsTrackable(Element? element)
    {
        if (element is null || element.ViewSpecific) return false;
        if (element is ElementType) return false;
        var cat = element.Category;
        if (cat is null) return false;
        if (cat.CategoryType == CategoryType.Internal) return false;
        if (cat.CategoryType == CategoryType.Model) return true;
        if (cat.CategoryType == CategoryType.Annotation)
            return AnnotationCategories.Contains(cat.Id.Value);
        return false;
    }

    /// <summary>Location curve/point, dimension origin, view bbox, or identity fallback.</summary>
    public static bool TryGetAnchorMatrix(Element element, Document doc, out double[] matrix)
    {
        if (RevitLocationUtil.TryGetMatrix(element, out matrix))
            return true;

        if (TryGetSpecialOrigin(element, out matrix))
            return true;

        try
        {
            var view = doc.ActiveView;
            if (view is not null)
            {
                var viewBox = element.get_BoundingBox(view);
                if (TryMatrixFromBox(viewBox, out matrix))
                    return true;
            }

            var modelBox = element.get_BoundingBox(null);
            if (TryMatrixFromBox(modelBox, out matrix))
                return true;
        }
        catch
        {
            // fall through to identity anchor
        }

        matrix = TransformMatrix.Identity();
        return true;
    }

    public static string ElementKind(Element element) =>
        element.Category?.Name ?? "element";

    private static bool TryGetSpecialOrigin(Element element, out double[] matrix)
    {
        matrix = TransformMatrix.Identity();
        try
        {
            if (element is Dimension dimension)
            {
                SetTranslation(matrix, dimension.Origin);
                return true;
            }

            if (element is FamilyInstance instance)
            {
                SetTranslation(matrix, instance.GetTransform().Origin);
                return true;
            }

            if (element is Wall wall && wall.Location is LocationCurve lc && lc.Curve is not null)
            {
                var mid = lc.Curve.Evaluate(0.5, true);
                SetTranslation(matrix, mid);
                return true;
            }
        }
        catch
        {
            return false;
        }

        return false;
    }

    private static bool TryMatrixFromBox(BoundingBoxXYZ? box, out double[] matrix)
    {
        matrix = TransformMatrix.Identity();
        if (box is null) return false;
        var center = (box.Min + box.Max) * 0.5;
        SetTranslation(matrix, center);
        return true;
    }

    private static void SetTranslation(double[] matrix, XYZ point)
    {
        matrix[12] = point.X;
        matrix[13] = point.Y;
        matrix[14] = point.Z;
    }
}
