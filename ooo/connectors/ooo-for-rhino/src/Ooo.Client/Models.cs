using System;
using System.Text.Json.Serialization;

namespace Ooo.Client;

public sealed class CreateProjectRequest
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("project_id")]
    public string? ProjectId { get; set; }
}

public sealed class CreateProjectResponse
{
    [JsonPropertyName("project_id")]
    public string ProjectId { get; set; } = "";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("default_timeline_id")]
    public string DefaultTimelineId { get; set; } = "tl_main";
}

public sealed class SubmitRecordResponse
{
    [JsonPropertyName("record_id")]
    public string RecordId { get; set; } = "";

    [JsonPropertyName("timeline_head")]
    public string TimelineHead { get; set; } = "";
}

public sealed class HistoryResponse
{
    [JsonPropertyName("entries")]
    public HistoryEntry[] Entries { get; set; } = Array.Empty<HistoryEntry>();

    [JsonPropertyName("timeline_head")]
    public string? TimelineHead { get; set; }
}

public sealed class HistoryEntry
{
    [JsonPropertyName("record_id")]
    public string RecordId { get; set; } = "";

    [JsonPropertyName("timeline_id")]
    public string TimelineId { get; set; } = "";

    [JsonPropertyName("timestamp")]
    public string Timestamp { get; set; } = "";

    [JsonPropertyName("label")]
    public string? Label { get; set; }

    [JsonPropertyName("actor")]
    public string Actor { get; set; } = "";

    /// <summary>Command / event name (e.g. Move, ExtrudeCrv) — not the host CAD tool.</summary>
    [JsonPropertyName("tool")]
    public string Tool { get; set; } = "";

    /// <summary>Host CAD ToolRef — use CadHostTool.* (rhino, revit, illustrator, …). Required for ORWD training.</summary>
    [JsonPropertyName("host_tool")]
    public string? HostTool { get; set; }

    /// <summary>ChangeClass values from the Echo record (MOVED, CREATED, …).</summary>
    [JsonPropertyName("change_classes")]
    public string[]? ChangeClasses { get; set; }

    /// <summary>Channels touched: spatial | geometry | material | relation.</summary>
    [JsonPropertyName("channels")]
    public string[]? Channels { get; set; }

    /// <summary>Rhino layer names (or host part tags) touched in this moment — ORWD scope.</summary>
    [JsonPropertyName("affected_layers")]
    public string[]? AffectedLayers { get; set; }
}

public sealed class ResolveNodeRequest
{
    [JsonPropertyName("native_ref")]
    public string NativeRef { get; set; } = "";

    [JsonPropertyName("mint")]
    public bool Mint { get; set; } = true;
}

public sealed class GetProjectResponse
{
    [JsonPropertyName("project_id")]
    public string ProjectId { get; set; } = "";

    [JsonPropertyName("timelines")]
    public TimelineSummary[] Timelines { get; set; } = Array.Empty<TimelineSummary>();
}

public sealed class TimelineSummary
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [JsonPropertyName("head")]
    public string? Head { get; set; }
}

public sealed class ResolveNodeResponse
{
    [JsonPropertyName("native_ref")]
    public string NativeRef { get; set; } = "";

    [JsonPropertyName("node_id")]
    public string NodeId { get; set; } = "";

    [JsonPropertyName("minted")]
    public bool Minted { get; set; }
}

public sealed class PoolPutRequest
{
    [JsonPropertyName("content_hash")]
    public string ContentHash { get; set; } = "";

    [JsonPropertyName("bytes_base64")]
    public string BytesBase64 { get; set; } = "";
}

public sealed class PoolPutResponse
{
    [JsonPropertyName("uri")]
    public string Uri { get; set; } = "";

    [JsonPropertyName("content_hash")]
    public string ContentHash { get; set; } = "";
}

// --- Mist presence + live (Phase 2/3) ---

public sealed class MistTipPatch
{
    [JsonPropertyName("timeline_id")]
    public string TimelineId { get; set; } = "";

    [JsonPropertyName("head_record_id")]
    public string HeadRecordId { get; set; } = "";

    [JsonPropertyName("label")]
    public string? Label { get; set; }
}

public sealed class MistPresencePeer
{
    [JsonPropertyName("user_id")]
    public string UserId { get; set; } = "";

    [JsonPropertyName("display_name")]
    public string DisplayName { get; set; } = "";

    [JsonPropertyName("document_id")]
    public string DocumentId { get; set; } = "";

    [JsonPropertyName("timeline_id")]
    public string TimelineId { get; set; } = "";

    [JsonPropertyName("status")]
    public string Status { get; set; } = "";

    [JsonPropertyName("tip")]
    public MistTipPatch? Tip { get; set; }
}

public sealed class MistPresenceResponse
{
    [JsonPropertyName("peers")]
    public MistPresencePeer[] Peers { get; set; } = Array.Empty<MistPresencePeer>();
}

public sealed class MistLiveSeat
{
    [JsonPropertyName("user_id")]
    public string UserId { get; set; } = "";

    [JsonPropertyName("seat")]
    public string Seat { get; set; } = "";
}

public sealed class MistLiveSession
{
    [JsonPropertyName("session_id")]
    public string SessionId { get; set; } = "";

    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("document_id")]
    public string DocumentId { get; set; } = "";

    [JsonPropertyName("closed")]
    public bool Closed { get; set; }

    [JsonPropertyName("next_seq")]
    public long NextSeq { get; set; }

    [JsonPropertyName("seats")]
    public MistLiveSeat[] Seats { get; set; } = Array.Empty<MistLiveSeat>();

    [JsonPropertyName("mutator_count")]
    public int MutatorCount { get; set; }

    [JsonPropertyName("mutator_max")]
    public int MutatorMax { get; set; }
}

public sealed class MistOpDto
{
    [JsonPropertyName("user_id")]
    public string UserId { get; set; } = "";

    [JsonPropertyName("client_clock")]
    public long ClientClock { get; set; }

    [JsonPropertyName("node_id")]
    public string NodeId { get; set; } = "";

    [JsonPropertyName("channel")]
    public string Channel { get; set; } = "";

    [JsonPropertyName("payload")]
    public object? Payload { get; set; }

    [JsonPropertyName("seq")]
    public long Seq { get; set; }
}

public sealed class MistLiveOpsResponse
{
    [JsonPropertyName("ops")]
    public MistOpDto[] Ops { get; set; } = Array.Empty<MistOpDto>();

    [JsonPropertyName("session")]
    public MistLiveSession? Session { get; set; }
}

public sealed class MistCompositionLinkDto
{
    [JsonPropertyName("part_document_id")]
    public string PartDocumentId { get; set; } = "";

    [JsonPropertyName("label")]
    public string Label { get; set; } = "";

    [JsonPropertyName("visible")]
    public bool Visible { get; set; } = true;
}

public sealed class MistCompositionDto
{
    [JsonPropertyName("shell_document_id")]
    public string ShellDocumentId { get; set; } = "";

    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("links")]
    public MistCompositionLinkDto[] Links { get; set; } = Array.Empty<MistCompositionLinkDto>();
}
