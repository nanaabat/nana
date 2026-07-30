namespace Ooo.Rhino;

/// <summary>Controls marriage / merge replay conflict and prompt behavior.</summary>
internal sealed class MergeReplayOptions
{
    public bool Interactive { get; set; } = true;

    /// <summary>Replaying parent-line future through a disturbed fork (conflict detection on).</summary>
    public bool ParentFutureReplay { get; set; }

    public static MergeReplayOptions BranchWork(bool interactive) =>
        new() { Interactive = interactive, ParentFutureReplay = false };

    public static MergeReplayOptions ParentFuture(bool interactive) =>
        new() { Interactive = interactive, ParentFutureReplay = true };
}
