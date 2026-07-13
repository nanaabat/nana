using System;
using System.Collections.Generic;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>MVP 1B — restore spatial state at a history record.</summary>
public static class LandService
{
    public sealed class LandResult
    {
        public LandResult(bool ok, int applied, string? recordId, string? error)
        {
            Ok = ok;
            Applied = applied;
            RecordId = recordId;
            Error = error;
        }

        public bool Ok { get; }
        public int Applied { get; }
        public string? RecordId { get; }
        public string? Error { get; }

        public static LandResult Fail(string error) => new(false, 0, null, error);
    }

    public static LandResult ApplySpatial(
        Document doc,
        DocumentSession session,
        string atRecordId,
        bool previewOnly = false)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return LandResult.Fail("Not connected — run OooConnect.");

        var client = OooRevitApplication.Instance.Client;
        if (client is null)
            return LandResult.Fail("OOO client not initialized.");

        if (!previewOnly && string.Equals(session.LandedRecordId, atRecordId, StringComparison.Ordinal))
        {
            return new LandResult(true, 0, atRecordId, null);
        }

        session.SuppressCapture = true;
        try
        {
            var pull = client
                .PullConfigurationAsync(session.ProjectId!, atRecordId, OooRevitFeature.ToolRef, session.TimelineId)
                .GetAwaiter()
                .GetResult();

            session.TimelineHead = pull.Configuration.RecordId ?? session.TimelineHead;

            var applied = 0;
            var hidden = 0;
            var txLabel = previewOnly ? $"OOO Preview @ {atRecordId}" : $"OOO Land @ {atRecordId}";
            using var tx = new Transaction(doc, txLabel);
            tx.Start();
            try
            {
                foreach (var entity in pull.Configuration.Entities)
                {
                    if (entity.Removed) continue;

                    string? uniqueId = null;
                    if (session.TryGetUniqueIdForNode(entity.NodeId, out var mapped))
                        uniqueId = mapped;
                    else if (TryParseRevitUniqueId(entity.NodeId, pull.NodeMap, out var parsed))
                        uniqueId = parsed;

                    if (uniqueId is null) continue;
                    var element = doc.GetElement(uniqueId);
                    if (element is null) continue;

                    if (entity.Transform.Matrix is { Length: 16 }
                        && RevitLocationUtil.TryApplyMatrix(element, entity.Transform.Matrix, doc))
                    {
                        applied++;
                    }

                    if (entity.Appearance.Properties.Count > 0)
                    {
                        RevitParameterCapture.ApplyProperties(element, entity.Appearance.Properties);
                        applied++;
                    }
                }

                tx.Commit();
            }
            catch
            {
                if (tx.HasStarted()) tx.RollBack();
                throw;
            }

            if (previewOnly)
                hidden = RevitPreviewVisibility.ApplyExistenceFilter(doc, session, pull);
            else
                RevitPreviewVisibility.ClearPreview(doc, session);

            foreach (var entity in pull.Configuration.Entities)
            {
                if (entity.Removed) continue;
                if (!session.TryGetUniqueIdForNode(entity.NodeId, out var uid)
                    && !TryParseRevitUniqueId(entity.NodeId, pull.NodeMap, out uid))
                    continue;

                if (entity.Transform.Matrix is { Length: 16 })
                    session.UpdateMatrix(uid!, entity.Transform.Matrix);

                if (entity.Appearance.Properties.Count > 0 && doc.GetElement(uid!) is { } el)
                {
                    RevitParameterCapture.ApplyProperties(el, entity.Appearance.Properties);
                    session.ReplaceParameters(uid!, RevitParameterCapture.Snapshot(el));
                }
            }

            session.ViewingRecordId = atRecordId;
            if (!previewOnly)
                session.LandedRecordId = atRecordId;
            HistoryUiHost.RefreshAll();
            return new LandResult(true, applied + hidden, atRecordId, null);
        }
        catch (Exception ex)
        {
            return LandResult.Fail(ex.Message);
        }
        finally
        {
            session.SuppressCapture = false;
        }
    }

    private static bool TryParseRevitUniqueId(
        string nodeId,
        Dictionary<string, string> nodeMap,
        out string uniqueId)
    {
        uniqueId = "";
        if (nodeMap.TryGetValue(nodeId, out var nativeRef)
            && nativeRef.StartsWith("revit:", StringComparison.OrdinalIgnoreCase))
        {
            uniqueId = nativeRef.Substring("revit:".Length);
            return true;
        }

        return false;
    }
}
