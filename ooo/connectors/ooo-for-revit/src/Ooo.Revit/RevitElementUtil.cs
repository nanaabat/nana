using System;
using System.Collections.Generic;
using System.Globalization;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Which Revit elements and anchors OOO tracks for capture.</summary>
internal static class RevitElementUtil
{
    public static bool IsTrackable(Element? element)
    {
        if (element is null || element.ViewSpecific) return false;
        if (element is ElementType) return false;
        var cat = element.Category;
        if (cat is null) return false;
        return cat.CategoryType == CategoryType.Model;
    }

    /// <summary>Location curve/point when present; otherwise bbox center for floors, roofs, etc.</summary>
    public static bool TryGetAnchorMatrix(Element element, out double[] matrix)
    {
        if (RevitLocationUtil.TryGetMatrix(element, out matrix))
            return true;

        try
        {
            var box = element.get_BoundingBox(null);
            if (box is null) return false;
            var center = (box.Min + box.Max) * 0.5;
            matrix = TransformMatrix.Identity();
            matrix[12] = center.X;
            matrix[13] = center.Y;
            matrix[14] = center.Z;
            return true;
        }
        catch
        {
            return false;
        }
    }

    public static string ElementKind(Element element) =>
        element.Category?.Name ?? "element";
}
