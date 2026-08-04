using System.Collections.Generic;
using Ooo.Client;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

internal static class ObjectRegistry
{
    internal static void RegisterFromSyncedMatrix(
        DocumentSession session,
        RhinoObject obj,
        string nodeId,
        double[] syncMatrix,
        string? firstSeenRecordId)
    {
        var guid = obj.Id;
        var genesisGeo = obj.Geometry!.Duplicate();

        if (!RhinoTransformUtil.FromMatrix(syncMatrix).TryGetInverse(out var invSync))
        {
            session.SetGenesisSnapshot(guid, genesisGeo, TransformMatrix.Identity());
            session.SetObject(guid, nodeId, syncMatrix, firstSeenRecordId: firstSeenRecordId);
        }
        else
        {
            genesisGeo.Transform(invSync);
            session.SetGenesisSnapshot(guid, genesisGeo, TransformMatrix.Identity());
            session.SetObject(guid, nodeId, syncMatrix, firstSeenRecordId: firstSeenRecordId);
        }

        OooObjectIdentity.Stamp(obj.Document, session, obj, nodeId);
    }

    internal static void RegisterFromDocumentPose(
        DocumentSession session,
        RhinoObject obj,
        string nodeId,
        string? firstSeenRecordId)
    {
        var guid = obj.Id;
        var matrix = ObservedLogicalMatrix(session, obj);
        var genesisGeo = obj.Geometry!.Duplicate();

        if (!RhinoTransformUtil.FromMatrix(matrix).TryGetInverse(out var inv))
        {
            session.SetGenesisSnapshot(guid, genesisGeo, TransformMatrix.Identity());
            session.SetObject(guid, nodeId, matrix, firstSeenRecordId: firstSeenRecordId);
        }
        else
        {
            genesisGeo.Transform(inv);
            session.SetGenesisSnapshot(guid, genesisGeo, TransformMatrix.Identity());
            session.SetObject(guid, nodeId, matrix, firstSeenRecordId: firstSeenRecordId);
        }

        OooObjectIdentity.Stamp(obj.Document, session, obj, nodeId);
    }

    internal static Dictionary<string, double[]> MatricesByNode(PullConfigurationResponse pull)
    {
        var map = new Dictionary<string, double[]>();
        foreach (var entity in pull.Configuration.Entities)
        {
            if (entity.Removed) continue;
            if (entity.Transform.Matrix is not { Length: 16 }) continue;
            map[entity.NodeId] = entity.Transform.Matrix;
        }

        return map;
    }

    internal static double[] ObservedLogicalMatrix(DocumentSession session, RhinoObject obj)
    {
        if (obj is InstanceObject inst)
            return RhinoTransformUtil.ObjectWorldMatrix(inst);

        if (obj.GetDynamicTransform(out var xf) && !RhinoTransformUtil.IsIdentityTransform(xf))
            return RhinoTransformUtil.ToMatrix(xf);

        if (session.TryGetObject(obj.Id, out var state))
            return (double[])state.Matrix.Clone();

        return TransformMatrix.Identity();
    }
}
