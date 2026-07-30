using System;
using System.Collections.Generic;
using System.Text.Json;

namespace Ooo.Client;

/// <summary>Build OOO record JSON payloads for MVP 1A spatial capture.</summary>
public static class RecordBuilder
{
    private static readonly Random Rng = new();

    public static string MintRecordId() => $"rec_{DateTime.UtcNow:yyyyMMddHHmmss}{Rng.Next(1000, 9999)}";

    /// <summary>Temporary local id for offline capture (ADR-005); remapped on Core ack.</summary>
    public static string MintLocalRecordId() =>
        $"rec_local_{DateTime.UtcNow:yyyyMMddHHmmss}{Rng.Next(1000, 9999)}";

    public static JsonElement Bootstrap(string projectId, string recordId, string tool = "rhino", string actor = "rhino-user")
    {
        var json = $$"""
        {
          "id": "{{recordId}}",
          "project_id": "{{projectId}}",
          "timeline_id": "tl_main",
          "predecessors": ["{{recordId}}"],
          "timestamp": "{{IsoNow()}}",
          "transaction": { "kind": "atomic", "label": "Project genesis" },
          "provenance": { "actor": "{{Escape(actor)}}", "tool": "{{Escape(tool)}}" },
          "status": "confirmed"
        }
        """;
        return JsonDocument.Parse(json).RootElement.Clone();
    }

    public sealed class SpatialMovePayload
    {
        public SpatialMovePayload(string nodeId, double[] oldMatrix, double[] newMatrix)
        {
            NodeId = nodeId;
            OldMatrix = oldMatrix;
            NewMatrix = newMatrix;
        }

        public string NodeId { get; }
        public double[] OldMatrix { get; }
        public double[] NewMatrix { get; }
    }

    /// <summary>A newly created object (Copy, Mirror-copy, drawn line, paste) born at this record.</summary>
    public sealed class SpatialCreatePayload
    {
        public SpatialCreatePayload(
            string nodeId,
            string kind,
            string geometricClass,
            double[] matrix,
            GeometryRefPayload? geometry = null)
        {
            NodeId = nodeId;
            Kind = kind;
            GeometricClass = geometricClass;
            Matrix = matrix;
            Geometry = geometry;
        }

        public string NodeId { get; }
        public string Kind { get; }
        public string GeometricClass { get; }
        public double[] Matrix { get; }

        /// <summary>Optional persisted-geometry handle so this object survives a close-without-save.</summary>
        public GeometryRefPayload? Geometry { get; }
    }

    /// <summary>
    /// One appearance property change on an existing object (1C material): e.g. color, color_source,
    /// material_index. <paramref name="oldValueJson"/>/<paramref name="newValueJson"/> are raw JSON
    /// literals (already serialized) — a quoted string like <c>"#ff0000"</c> or a number like <c>3</c>.
    /// </summary>
    public sealed class MaterialChangePayload
    {
        public MaterialChangePayload(string nodeId, string property, string oldValueJson, string newValueJson)
        {
            NodeId = nodeId;
            Property = property;
            OldValueJson = oldValueJson;
            NewValueJson = newValueJson;
        }

        public string NodeId { get; }
        public string Property { get; }
        public string OldValueJson { get; }
        public string NewValueJson { get; }
    }

    /// <summary>
    /// An in-place geometry reshape of an existing node (1D): its genesis blob changed (e.g. control-point
    /// edit, Fillet, an operation OOO didn't recognize). Replayed as <c>geometry.modified</c>, so records
    /// before this show the old shape and records from here on show the new one.
    /// </summary>
    public sealed class GeometryModifyPayload
    {
        public GeometryModifyPayload(string nodeId, GeometryRefPayload oldRef, GeometryRefPayload newRef)
        {
            NodeId = nodeId;
            OldRef = oldRef;
            NewRef = newRef;
        }

        public string NodeId { get; }
        public GeometryRefPayload OldRef { get; }
        public GeometryRefPayload NewRef { get; }
    }

    /// <summary>Handle to geometry bytes stored in the OOO Core pool (genesis snapshot of an object).</summary>
    public sealed class GeometryRefPayload
    {
        public GeometryRefPayload(
            string contentHash,
            string format,
            long byteLength,
            double[] boundsMin,
            double[] boundsMax,
            double precision)
        {
            ContentHash = contentHash;
            Format = format;
            ByteLength = byteLength;
            BoundsMin = boundsMin;
            BoundsMax = boundsMax;
            Precision = precision;
        }

        public string ContentHash { get; }
        public string Format { get; }
        public long ByteLength { get; }
        public double[] BoundsMin { get; }
        public double[] BoundsMax { get; }
        public double Precision { get; }
    }

    public static JsonElement SpatialMove(
        string projectId,
        string recordId,
        string predecessor,
        string nodeId,
        double[] oldMatrix,
        double[] newMatrix,
        string label,
        string actor = "rhino-user") =>
        SpatialBatch(
            projectId,
            recordId,
            predecessor,
            [new SpatialMovePayload(nodeId, oldMatrix, newMatrix)],
            label,
            actor);

    /// <summary>One timeline record for one transform moment (supports multi-select).</summary>
    public static JsonElement SpatialBatch(
        string projectId,
        string recordId,
        string predecessor,
        IReadOnlyList<SpatialMovePayload> moves,
        string label,
        string actor = "rhino-user") =>
        SpatialBatch(projectId, recordId, predecessor, moves, Array.Empty<SpatialCreatePayload>(), label, actor);

    public static JsonElement SpatialBatch(
        string projectId,
        string recordId,
        string predecessor,
        IReadOnlyList<SpatialMovePayload> moves,
        IReadOnlyList<SpatialCreatePayload> creates,
        string label,
        string actor = "rhino-user") =>
        SpatialBatch(projectId, recordId, predecessor, moves, creates, Array.Empty<string>(), label, actor);

    /// <summary>
    /// One timeline record for one moment: moved (existing objects), created (new objects from
    /// Copy/Mirror/draw/paste), and removed (objects consumed by Boolean/Trim/Split/Union/Delete).
    /// Created objects are born at this record; removed objects die at it — so pull-configuration and
    /// Land reflect the exact lifespan of every object as you travel the timeline.
    /// </summary>
    public static JsonElement SpatialBatch(
        string projectId,
        string recordId,
        string predecessor,
        IReadOnlyList<SpatialMovePayload> moves,
        IReadOnlyList<SpatialCreatePayload> creates,
        IReadOnlyList<string> removedNodeIds,
        string label,
        string actor = "rhino-user") =>
        SpatialBatch(projectId, recordId, predecessor, moves, creates, removedNodeIds,
            Array.Empty<MaterialChangePayload>(), label, actor);

    /// <summary>
    /// One timeline record for one moment, including the 1C material channel: moved, created, removed,
    /// and appearance changes (color/material) on existing objects. Land replays every channel so a moment
    /// is restored exactly as it was — position, shape, AND how it looked.
    /// </summary>
    public static JsonElement SpatialBatch(
        string projectId,
        string recordId,
        string predecessor,
        IReadOnlyList<SpatialMovePayload> moves,
        IReadOnlyList<SpatialCreatePayload> creates,
        IReadOnlyList<string> removedNodeIds,
        IReadOnlyList<MaterialChangePayload> materials,
        string label,
        string actor = "rhino-user",
        string tool = "rhino",
        string timeline = "tl_main",
        IReadOnlyList<GeometryModifyPayload>? geometryModifies = null)
    {
        geometryModifies ??= Array.Empty<GeometryModifyPayload>();
        if (moves.Count == 0 && creates.Count == 0 && removedNodeIds.Count == 0
            && materials.Count == 0 && geometryModifies.Count == 0)
            throw new ArgumentException("At least one move, create, remove, reshape, or material change is required.", nameof(moves));

        var movedParts = new List<string>(moves.Count + creates.Count);
        var createdParts = new List<string>(creates.Count);
        var removedParts = new List<string>(removedNodeIds.Count);
        var summaryParts = new List<string>(moves.Count + creates.Count + removedNodeIds.Count);

        foreach (var move in moves)
        {
            var oldM = TransformMatrix.Format(move.OldMatrix);
            var newM = TransformMatrix.Format(move.NewMatrix);
            movedParts.Add($$"""
                {
                  "node_id": "{{move.NodeId}}",
                  "old_transform": { "matrix": [{{oldM}}] },
                  "new_transform": { "matrix": [{{newM}}] }
                }
                """);
            summaryParts.Add($$"""
                {
                  "node_id": "{{move.NodeId}}",
                  "class": "MOVED",
                  "channels_changed": ["spatial"]
                }
                """);
        }

        foreach (var create in creates)
        {
            var identity = TransformMatrix.Format(TransformMatrix.Identity());
            var poseM = TransformMatrix.Format(create.Matrix);

            // Born this record: geometry.created makes the entity exist (class/kind) and, when present,
            // a pool geometry handle; spatial.moved sets its pose so Land can place it from here forward.
            var geometryField = create.Geometry is { } g
                ? $$"""
                  ,"geometry": {
                    "content_hash": "{{g.ContentHash}}",
                    "format": "{{g.Format}}",
                    "byte_length": {{g.ByteLength}},
                    "bounds": { "min": [{{FormatVec(g.BoundsMin)}}], "max": [{{FormatVec(g.BoundsMax)}}] },
                    "precision": {{Num(g.Precision)}}
                  }
                """
                : "";

            createdParts.Add($$"""
                {
                  "node_id": "{{create.NodeId}}",
                  "kind": "{{Escape(create.Kind)}}",
                  "class": "{{create.GeometricClass}}"{{geometryField}}
                }
                """);
            movedParts.Add($$"""
                {
                  "node_id": "{{create.NodeId}}",
                  "old_transform": { "matrix": [{{identity}}] },
                  "new_transform": { "matrix": [{{poseM}}] }
                }
                """);
            summaryParts.Add($$"""
                {
                  "node_id": "{{create.NodeId}}",
                  "class": "CREATED",
                  "channels_changed": ["geometry", "spatial"]
                }
                """);
        }

        foreach (var nodeId in removedNodeIds)
        {
            removedParts.Add($"\"{nodeId}\"");
            summaryParts.Add($$"""
                {
                  "node_id": "{{nodeId}}",
                  "class": "REMOVED",
                  "channels_changed": ["geometry"]
                }
                """);
        }

        var modifiedParts = new List<string>(geometryModifies.Count);
        foreach (var mod in geometryModifies)
        {
            modifiedParts.Add($$"""
                {
                  "node_id": "{{mod.NodeId}}",
                  "old_ref": {{GeometryRefJson(mod.OldRef)}},
                  "new_ref": {{GeometryRefJson(mod.NewRef)}}
                }
                """);
            summaryParts.Add($$"""
                {
                  "node_id": "{{mod.NodeId}}",
                  "class": "REPLACED",
                  "channels_changed": ["geometry"]
                }
                """);
        }

        var materialParts = new List<string>(materials.Count);
        foreach (var change in materials)
        {
            materialParts.Add($$"""
                {
                  "node_id": "{{change.NodeId}}",
                  "property": "{{Escape(change.Property)}}",
                  "old_value": {{change.OldValueJson}},
                  "new_value": {{change.NewValueJson}}
                }
                """);
            summaryParts.Add($$"""
                {
                  "node_id": "{{change.NodeId}}",
                  "class": "MATERIAL_ONLY",
                  "channels_changed": ["material"]
                }
                """);
        }

        var deltaSections = new List<string>(3);
        if (createdParts.Count > 0 || removedParts.Count > 0 || modifiedParts.Count > 0)
        {
            var geometryParts = new List<string>(3);
            if (createdParts.Count > 0)
            {
                geometryParts.Add($$"""
                "created": [
                    {{string.Join(",\n                    ", createdParts)}}
                  ]
                """);
            }
            if (removedParts.Count > 0)
            {
                geometryParts.Add($$"""
                "removed": [{{string.Join(", ", removedParts)}}]
                """);
            }
            if (modifiedParts.Count > 0)
            {
                geometryParts.Add($$"""
                "modified": [
                    {{string.Join(",\n                    ", modifiedParts)}}
                  ]
                """);
            }

            deltaSections.Add($$"""
            "geometry": {
              {{string.Join(",\n              ", geometryParts)}}
            }
            """);
        }
        if (materialParts.Count > 0)
        {
            deltaSections.Add($$"""
            "material": {
              "modified": [
                {{string.Join(",\n                ", materialParts)}}
              ]
            }
            """);
        }
        if (movedParts.Count > 0)
        {
            deltaSections.Add($$"""
            "spatial": {
              "moved": [
                {{string.Join(",\n                ", movedParts)}}
              ]
            }
            """);
        }

        var json = $$"""
        {
          "id": "{{recordId}}",
          "project_id": "{{projectId}}",
          "timeline_id": "{{Escape(timeline)}}",
          "predecessors": ["{{predecessor}}"],
          "timestamp": "{{IsoNow()}}",
          "transaction": { "kind": "atomic", "label": "{{Escape(label)}}" },
          "deltas": {
            {{string.Join(",\n            ", deltaSections)}}
          },
          "change_summary": [
            {{string.Join(",\n            ", summaryParts)}}
          ],
          "provenance": { "actor": "{{Escape(actor)}}", "tool": "{{Escape(tool)}}" },
          "status": "confirmed"
        }
        """;
        return JsonDocument.Parse(json).RootElement.Clone();
    }

    public static string NativeRef(Guid rhinoObjectId) => $"rhino:{rhinoObjectId:D}";

    public static string RevitNativeRef(string uniqueId) => $"revit:{uniqueId}";

    /// <summary>The Core <c>GeometryRef</c> JSON object (content-addressed pool handle + bounds).</summary>
    private static string GeometryRefJson(GeometryRefPayload g) => $$"""
        {
          "content_hash": "{{g.ContentHash}}",
          "format": "{{g.Format}}",
          "byte_length": {{g.ByteLength}},
          "bounds": { "min": [{{FormatVec(g.BoundsMin)}}], "max": [{{FormatVec(g.BoundsMax)}}] },
          "precision": {{Num(g.Precision)}}
        }
        """;

    private static string FormatVec(double[] v) =>
        string.Join(", ", System.Array.ConvertAll(v, Num));

    private static string Num(double d) =>
        d.ToString("R", System.Globalization.CultureInfo.InvariantCulture);

    private static string IsoNow() => DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");

    private static string Escape(string s) => s.Replace("\\", "\\\\").Replace("\"", "\\\"");
}
