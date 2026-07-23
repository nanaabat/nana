using System;
using System.Collections.Concurrent;
using System.Collections.Generic;

namespace Ooo.Rhino;

/// <summary>
/// Per-document ORWD author state: after Accept, Visual next offers refine moves
/// that build on the chosen massing instead of more first-start variants.
/// Also tracks disliked suggestions so Visual next can diversify.
/// </summary>
internal static class OrwdAuthorSession
{
    private static readonly ConcurrentDictionary<uint, State> ByDoc = new();

    internal sealed class State
    {
        public string Intent { get; set; } = "";
        public string Kind { get; set; } = "massing";
        public string ChosenVariant { get; set; } = "detailed";
        public int RefineStage { get; set; }
        public string? AcceptedRecordId { get; set; }
        public string? AcceptedLabel { get; set; }
        /// <summary>World origin of the accepted massing (refine rebuilds here, not beside it).</summary>
        public double OriginX { get; set; }
        public double OriginY { get; set; }
        public double OriginZ { get; set; }
        public double Scale { get; set; } = 1.0;
        public bool HasAccepted => !string.IsNullOrWhiteSpace(AcceptedRecordId);
        public bool HasPlacement => Scale > 0;

        /// <summary>Candidate ids the user rejected / skipped; Visual next rotates past these.</summary>
        public HashSet<string> DislikedIds { get; } = new(StringComparer.Ordinal);

        /// <summary>Bumps each Visual next / Reject so Suggest shows a different slice.</summary>
        public int DiversifyRound { get; set; }

        public string? LastSuggestCandidateId { get; set; }
        public string? LastSuggestLabel { get; set; }
    }

    internal static State For(uint docSerial) =>
        ByDoc.GetOrAdd(docSerial, _ => new State());

    internal static void MarkAccepted(
        uint docSerial,
        string intent,
        string kind,
        string variant,
        string recordId,
        string label,
        double originX,
        double originY,
        double originZ,
        double scale)
    {
        var s = For(docSerial);
        s.Intent = intent ?? "";
        s.Kind = string.IsNullOrWhiteSpace(kind) ? "massing" : kind;
        s.ChosenVariant = string.IsNullOrWhiteSpace(variant) ? "detailed" : variant;
        s.AcceptedRecordId = recordId;
        s.AcceptedLabel = label;
        s.OriginX = originX;
        s.OriginY = originY;
        s.OriginZ = originZ;
        s.Scale = scale > 0 ? scale : 1.0;
        s.RefineStage = 0;
    }

    internal static void BumpRefine(uint docSerial) => For(docSerial).RefineStage++;

    internal static void NoteDisliked(uint docSerial, string? candidateId)
    {
        var s = For(docSerial);
        if (!string.IsNullOrWhiteSpace(candidateId))
            s.DislikedIds.Add(candidateId!);
        s.DiversifyRound++;
    }

    internal static void BumpDiversify(uint docSerial) => For(docSerial).DiversifyRound++;

    internal static void Clear(uint docSerial) => ByDoc.TryRemove(docSerial, out _);
}
