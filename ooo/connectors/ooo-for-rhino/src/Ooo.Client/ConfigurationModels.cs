using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Ooo.Client;

public sealed class PullConfigurationResponse
{
    [JsonPropertyName("configuration")]
    public ConfigurationDto Configuration { get; set; } = new();

    [JsonPropertyName("node_map")]
    public Dictionary<string, string> NodeMap { get; set; } = new();

    [JsonPropertyName("record_id")]
    public string RecordId { get; set; } = "";

    [JsonPropertyName("records_replayed")]
    public int RecordsReplayed { get; set; }
}

public sealed class ConfigurationDto
{
    [JsonPropertyName("schema_version")]
    public string SchemaVersion { get; set; } = "";

    [JsonPropertyName("record_id")]
    public string? RecordId { get; set; }

    [JsonPropertyName("entities")]
    public SpatialEntityDto[] Entities { get; set; } = Array.Empty<SpatialEntityDto>();
}

public sealed class SpatialEntityDto
{
    [JsonPropertyName("node_id")]
    public string NodeId { get; set; } = "";

    [JsonPropertyName("kind")]
    public string Kind { get; set; } = "";

    [JsonPropertyName("transform")]
    public TransformDto Transform { get; set; } = new();

    [JsonPropertyName("removed")]
    public bool Removed { get; set; }

    [JsonPropertyName("geometry")]
    public GeometrySourceDto? Geometry { get; set; }

    /// <summary>Appearance (color/material) at this record, so Land can restore how things looked (1C).</summary>
    [JsonPropertyName("appearance")]
    public AppearanceDto Appearance { get; set; } = new();

    /// <summary>Pool content hash of this entity's persisted geometry, if any.</summary>
    [JsonIgnore]
    public string? GeometryContentHash => Geometry?.Ref?.ContentHash;
}

public sealed class AppearanceDto
{
    [JsonPropertyName("material_id")]
    public string? MaterialId { get; set; }

    /// <summary>Per-property appearance state (color, color_source, material_index, ...).</summary>
    [JsonPropertyName("properties")]
    public Dictionary<string, System.Text.Json.JsonElement> Properties { get; set; } = new();
}

public sealed class GeometrySourceDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = "";

    [JsonPropertyName("ref")]
    public GeometryRefDto? Ref { get; set; }
}

public sealed class GeometryRefDto
{
    [JsonPropertyName("content_hash")]
    public string ContentHash { get; set; } = "";

    [JsonPropertyName("format")]
    public string Format { get; set; } = "";

    [JsonPropertyName("byte_length")]
    public long ByteLength { get; set; }
}

public sealed class TransformDto
{
    [JsonPropertyName("matrix")]
    public double[] Matrix { get; set; } = Array.Empty<double>();
}
