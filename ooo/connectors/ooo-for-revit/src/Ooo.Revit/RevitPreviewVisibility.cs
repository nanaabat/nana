using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Preview-only show/hide so the canvas matches entity lifespan at a record.</summary>
internal static class RevitPreviewVisibility
{
    public static int ApplyExistenceFilter(Document doc, DocumentSession session, PullConfigurationResponse pull)
    {
        var view = doc.ActiveView;
        if (view is null) return 0;

        var aliveNodes = new HashSet<string>(StringComparer.Ordinal);
        foreach (var entity in pull.Configuration.Entities)
        {
            if (!entity.Removed)
                aliveNodes.Add(entity.NodeId);
        }

        ResetTemporaryHide(view);
        session.ClearPreviewHidden();

        var toHide = new List<ElementId>();
        foreach (var uniqueId in session.TrackedUniqueIds.ToList())
        {
            if (!session.TryGetElement(uniqueId, out var state)) continue;
            var element = doc.GetElement(uniqueId);
            if (element is null) continue;

            if (!aliveNodes.Contains(state.NodeId))
                toHide.Add(element.Id);
        }

        if (toHide.Count == 0)
            return 0;

        view.HideElementsTemporary(toHide);
        foreach (var id in toHide)
            session.PreviewHiddenElementIds.Add(id.Value);

        return toHide.Count;
    }

    public static void ClearPreview(Document doc, DocumentSession session)
    {
        var view = doc.ActiveView;
        if (view is null) return;

        ResetTemporaryHide(view);
        session.ClearPreviewHidden();
    }

    public static void ReapplyIfPreviewing(Document doc, DocumentSession session)
    {
        if (string.IsNullOrEmpty(session.ViewingRecordId)) return;
        if (string.Equals(session.ViewingRecordId, session.TimelineHead, StringComparison.Ordinal))
        {
            ClearPreview(doc, session);
            return;
        }

        var client = OooRevitApplication.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.ProjectId)) return;

        try
        {
            var pull = client
                .PullConfigurationAsync(session.ProjectId!, session.ViewingRecordId!, OooRevitFeature.ToolRef, session.TimelineId)
                .GetAwaiter()
                .GetResult();
            ApplyExistenceFilter(doc, session, pull);
        }
        catch
        {
            // View switch should not break the session.
        }
    }

    private static void ResetTemporaryHide(View view)
    {
        if (!view.CanUseTemporaryVisibilityModes()) return;
        view.DisableTemporaryViewMode(TemporaryViewMode.TemporaryHideIsolate);
    }
}
