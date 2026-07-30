using System;

namespace Ooo.Rhino;

/// <summary>
/// Mute Capture + appearance reconcile while Seal/Moment scrub mutates visibility/attrs.
/// Without this, ModifyAttributes during hover fires Idle reconcile → clears preview sticky →
/// records spurious Appearance / Undo / Recovered moments while scrubbing.
/// </summary>
internal readonly struct CaptureMute : IDisposable
{
    private readonly DocumentSession _session;
    private readonly bool _prevSuppress;
    private readonly bool _prevMaterial;

    private CaptureMute(DocumentSession session)
    {
        _session = session;
        _prevSuppress = session.SuppressCapture;
        _prevMaterial = session.MaterialCaptureSuspended;
        session.SuppressCapture = true;
        session.MaterialCaptureSuspended = true;
    }

    internal static CaptureMute Begin(DocumentSession session) => new(session);

    public void Dispose()
    {
        _session.SuppressCapture = _prevSuppress;
        _session.MaterialCaptureSuspended = _prevMaterial;
    }
}
