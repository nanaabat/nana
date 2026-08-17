using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Geometry;

namespace Ooo.Rhino;

internal sealed class ManualSessionTestHarness : IDisposable
{
    private readonly RhinoDoc _doc;
    private readonly DocumentSession _session;
    private readonly OooHttpClient _client;
    private readonly List<Guid> _createdObjectIds = new();
    private bool _disposed;

    private readonly string? _priorProjectId;
    private readonly string? _priorTimelineId;
    private readonly string? _priorTimelineHead;
    private readonly string? _priorGenesis;
    private readonly string? _priorSynced;
    private readonly string? _priorViewing;
    private readonly string? _priorLanded;
    private readonly string _priorActor;
    private readonly string? _priorConnectedPath;
    private readonly string? _priorSheetId;
    private readonly string? _priorSheetPath;
    private readonly bool _priorSuppress;

    internal string SandboxId { get; }
    internal RhinoDoc Doc => _doc;
    internal DocumentSession Session => _session;
    internal OooHttpClient Client => _client;

    private ManualSessionTestHarness(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string sandboxId)
    {
        _doc = doc;
        _session = session;
        _client = client;
        SandboxId = sandboxId;

        _priorProjectId = session.ProjectId;
        _priorTimelineId = session.TimelineId;
        _priorTimelineHead = session.TimelineHead;
        _priorGenesis = session.GenesisRecordId;
        _priorSynced = session.SyncedRecordId;
        _priorViewing = session.ViewingRecordId;
        _priorLanded = session.LandedRecordId;
        _priorActor = session.Actor;
        _priorConnectedPath = session.ConnectedDocumentPath;
        _priorSheetId = session.EchoSheetId;
        _priorSheetPath = session.EchoSheetPath;
        _priorSuppress = session.SuppressCapture;
    }

    internal static ManualSessionTestHarness Start(RhinoDoc doc, OooHttpClient client)
    {
        var sandboxId = SandboxGuard.NewSandboxId();
        if (!SandboxGuard.IsSandbox(sandboxId))
            throw new InvalidOperationException("sandbox id failed firewall check");

        client.CreateProjectAsync("ooo-manual-session-test", sandboxId).GetAwaiter().GetResult();

        var history = client.GetHistoryAsync(sandboxId, "tl_main").GetAwaiter().GetResult();
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var harness = new ManualSessionTestHarness(doc, session, client, sandboxId);

        session.ProjectId = sandboxId;
        session.TimelineId = "tl_main";
        session.TimelineHead = history.TimelineHead
            ?? history.Entries.LastOrDefault()?.RecordId;
        session.GenesisRecordId = history.Entries.FirstOrDefault()?.RecordId
            ?? session.TimelineHead;
        session.SyncedRecordId = null;
        session.ViewingRecordId = session.TimelineHead;
        session.LandedRecordId = null;
        session.Actor = "session-test";
        session.SuppressCapture = false;
        session.HistoryPreviewActive = false;
        session.EchoSheetId = $"sessiontest:{sandboxId}";
        session.EchoSheetPath = doc.Path;
        EchoHistory.Clear(doc, session);

        VaultReachability.MarkReachableOk(sandboxId);
        CaptureService.BaselineObjectsAsync(
                doc, session, client, session.GenesisRecordId, syncedRecordId: null)
            .GetAwaiter().GetResult();

        ManualSessionFailureLog.BeginRun(sandboxId);
        RhinoApp.WriteLine($"Manual session test: sandbox {sandboxId}");
        RhinoApp.WriteLine($"Failure log: {ManualSessionFailureLog.LogPath}");
        return harness;
    }

    internal bool RunStep(Func<RhinoDoc, Result> action, string label)
    {
        EchoSessionStep.Action = action;
        var ok = RhinoApp.RunScript("_EchoSessionStep ", false);
        if (!ok)
        {
            RhinoApp.WriteLine($"  step failed to run: {label}");
            return false;
        }

        RhinoApp.WriteLine($"  step ok: {label}");
        return true;
    }

    internal bool KeepForInspection { get; set; }

    internal Guid? AddBox(Point3d origin, double size = 5, string? name = null)
    {
        Guid? id = null;
        var ok = RunStep(doc =>
        {
            var box = new Box(
                Plane.WorldXY,
                new Interval(origin.X, origin.X + size),
                new Interval(origin.Y, origin.Y + size),
                new Interval(origin.Z, origin.Z + size));
            id = Track(doc, doc.Objects.AddBox(box), name);
            if (id is null) return Result.Failure;
            ZoomToObject(doc, id.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"AddBox {name ?? ""}");
        return ok ? id : null;
    }

    internal Guid? AddSphere(Point3d center, double radius, string? name = null)
    {
        Guid? id = null;
        var ok = RunStep(doc =>
        {
            id = Track(doc, doc.Objects.AddSphere(new Sphere(center, radius)), name);
            if (id is null) return Result.Failure;
            ZoomToObject(doc, id.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"AddSphere {name ?? ""} r={radius:0.#}");
        return ok ? id : null;
    }

    internal Guid? AddCylinder(Point3d baseCenter, double radius, double height, string? name = null)
    {
        Guid? id = null;
        var ok = RunStep(doc =>
        {
            var cyl = new Cylinder(new Circle(new Plane(baseCenter, Vector3d.ZAxis), radius), height);
            var brep = cyl.ToBrep(true, true);
            if (brep is null) return Result.Failure;
            id = Track(doc, doc.Objects.AddBrep(brep), name);
            if (id is null) return Result.Failure;
            ZoomToObject(doc, id.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"AddCylinder {name ?? ""}");
        return ok ? id : null;
    }

    internal Guid? AddCone(Point3d baseCenter, double radius, double height, string? name = null)
    {
        Guid? id = null;
        var ok = RunStep(doc =>
        {
            var cone = new Cone(new Plane(baseCenter, Vector3d.ZAxis), height, radius);
            var brep = cone.ToBrep(true);
            if (brep is null) return Result.Failure;
            id = Track(doc, doc.Objects.AddBrep(brep), name);
            if (id is null) return Result.Failure;
            ZoomToObject(doc, id.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"AddCone {name ?? ""}");
        return ok ? id : null;
    }

    internal Guid? AddTorus(Point3d center, double major, double minor, string? name = null)
    {
        Guid? id = null;
        var ok = RunStep(doc =>
        {
            var torus = new Torus(new Plane(center, Vector3d.ZAxis), major, minor);
            var brep = torus.ToNurbsSurface()?.ToBrep();
            if (brep is null) return Result.Failure;
            id = Track(doc, doc.Objects.AddBrep(brep), name);
            if (id is null) return Result.Failure;
            ZoomToObject(doc, id.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"AddTorus {name ?? ""}");
        return ok ? id : null;
    }

    internal bool RotateObject(Guid objectId, Point3d origin, Vector3d axis, double degrees)
    {
        return RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var xform = Transform.Rotation(degrees * Math.PI / 180.0, axis, origin);
            if (doc.Objects.Transform(objectId, xform, true) == Guid.Empty)
                return Result.Failure;
            ZoomToObject(doc, objectId);
            doc.Views.Redraw();
            return Result.Success;
        }, $"Rotate {degrees:0.#} deg");
    }

    internal bool ScaleObject(Guid objectId, Point3d origin, double factor)
    {
        return RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var xform = Transform.Scale(origin, factor);
            if (doc.Objects.Transform(objectId, xform, true) == Guid.Empty)
                return Result.Failure;
            ZoomToObject(doc, objectId);
            doc.Views.Redraw();
            return Result.Success;
        }, $"Scale x{factor:0.##}");
    }

    internal Guid? CopyObject(Guid objectId, Vector3d delta, string? name = null)
    {
        Guid? copyId = null;
        var ok = RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var xform = Transform.Translation(delta);
            copyId = doc.Objects.Transform(objectId, xform, false);
            if (copyId == Guid.Empty) return Result.Failure;
            Track(doc, copyId.Value, name);
            ZoomToObject(doc, copyId.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"Copy {name ?? ""}");
        return ok ? copyId : null;
    }

    /// <summary>Boolean difference: keep A, subtract B, delete both inputs, add result.</summary>
    internal Guid? BooleanDifference(Guid keepId, Guid subtractId, string? name = null)
    {
        Guid? resultId = null;
        var ok = RunStep(doc =>
        {
            var keep = doc.Objects.FindId(keepId);
            var cut = doc.Objects.FindId(subtractId);
            if (keep?.Geometry is null || cut?.Geometry is null) return Result.Failure;
            var a = BrepFrom(keep.Geometry);
            var b = BrepFrom(cut.Geometry);
            if (a is null || b is null) return Result.Failure;
            var diffs = Brep.CreateBooleanDifference(a, b, doc.ModelAbsoluteTolerance);
            if (diffs is null || diffs.Length == 0) return Result.Failure;
            doc.Objects.Delete(keepId, true);
            doc.Objects.Delete(subtractId, true);
            resultId = Track(doc, doc.Objects.AddBrep(diffs[0]), name);
            if (resultId is null) return Result.Failure;
            ZoomToObject(doc, resultId.Value);
            doc.Views.Redraw();
            return Result.Success;
        }, $"BooleanDifference {name ?? ""}");
        return ok ? resultId : null;
    }

    internal bool ReplaceWithCone(Guid objectId, double radius, double height)
    {
        return RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var center = obj.Geometry?.GetBoundingBox(true).Center ?? Point3d.Origin;
            var basePt = new Point3d(center.X, center.Y, center.Z - height * 0.5);
            var cone = new Cone(new Plane(basePt, Vector3d.ZAxis), height, radius);
            var brep = cone.ToBrep(true);
            if (brep is null || !doc.Objects.Replace(objectId, brep))
                return Result.Failure;
            ZoomToObject(doc, objectId);
            doc.Views.Redraw();
            return Result.Success;
        }, $"ReplaceWithCone r={radius:0.#} h={height:0.#}");
    }

    private Guid? Track(RhinoDoc doc, Guid id, string? name)
    {
        if (id == Guid.Empty) return null;
        if (!_createdObjectIds.Contains(id))
            _createdObjectIds.Add(id);
        if (!string.IsNullOrWhiteSpace(name))
        {
            var obj = doc.Objects.FindId(id);
            if (obj is not null)
            {
                obj.Attributes.Name = name;
                obj.CommitChanges();
            }
        }
        return id;
    }

    private static Brep? BrepFrom(GeometryBase geo) =>
        geo switch
        {
            Brep b => b,
            Extrusion e => e.ToBrep(),
            Surface s => s.ToBrep(),
            Mesh m => Brep.CreateFromMesh(m, true),
            _ => geo.Duplicate() as Brep,
        };

    internal bool MoveObject(Guid objectId, Vector3d delta)
    {
        return RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var xform = Transform.Translation(delta);
            var transformed = doc.Objects.Transform(objectId, xform, true);
            if (transformed == Guid.Empty)
                return Result.Failure;
            ZoomToObject(doc, objectId);
            doc.Views.Redraw();
            return Result.Success;
        }, $"Move {delta.X:0.#},{delta.Y:0.#},{delta.Z:0.#}");
    }

    internal bool ReplaceBoxLarger(Guid objectId, double halfExtent = 4)
    {
        return RunStep(doc =>
        {
            var obj = doc.Objects.FindId(objectId);
            if (obj is null || obj.IsDeleted) return Result.Failure;
            var center = obj.Geometry?.GetBoundingBox(true).Center ?? Point3d.Origin;
            var box = new Box(
                new Plane(center, Vector3d.ZAxis),
                new Interval(-halfExtent, halfExtent),
                new Interval(-halfExtent, halfExtent),
                new Interval(-halfExtent, halfExtent));
            if (!doc.Objects.Replace(objectId, box.ToBrep()!))
                return Result.Failure;
            ZoomToObject(doc, objectId);
            doc.Views.Redraw();
            return Result.Success;
        }, $"Reshape box halfExtent={halfExtent:0.#}");
    }

    internal void FlushJournal()
    {
        CaptureJournalFlushService.FlushAsync("manual_session_test").GetAwaiter().GetResult();
        for (var i = 0; i < 8; i++)
        {
            if (CaptureJournal.PendingCount(SandboxId) == 0) break;
            Thread.Sleep(250);
            CaptureJournalFlushService.FlushAsync("manual_session_test_retry")
                .GetAwaiter().GetResult();
        }
    }

    internal HistoryResponse LoadHistory()
    {
        FlushJournal();
        var history = RecoverHistory.LoadMerged(_client, SandboxId, _session.TimelineId);
        if (!string.IsNullOrEmpty(history.TimelineHead))
            _session.TimelineHead = history.TimelineHead;
        return history;
    }

    internal string? TipRecordId(HistoryResponse? history = null)
    {
        history ??= LoadHistory();
        return history.TimelineHead
               ?? _session.TimelineHead
               ?? history.Entries.LastOrDefault()?.RecordId;
    }

    internal bool SealTip(string name, out string? sealedRecordId)
    {
        sealedRecordId = TipRecordId();
        if (string.IsNullOrEmpty(sealedRecordId)) return false;
        var ok = SoftSealService.TrySeal(
            _session, sealedRecordId!, name, quiet: false, doc: _doc);
        if (ok)
            RhinoApp.WriteLine($"  SEAL named \"{name}\" on {sealedRecordId}");
        return ok;
    }

    internal void OpenHistoryForWatch()
    {
        HistoryPanelHost.EnterSwitcher(_doc);
        HistoryPanelHost.RefreshNowForSessionTest();
        _doc.Views.Redraw();
    }

    internal void RefreshHistoryForWatch()
    {
        FlushJournal();
        HistoryPanelHost.RefreshNowForSessionTest();
        _doc.Views.Redraw();
    }

    internal void PrintSealsAndMoments(string caseId)
    {
        var history = LoadHistory();
        var seals = Seals();
        RhinoApp.WriteLine($"  --- after {caseId}: {history.Entries.Length} moment(s), {seals.Count} seal(s) ---");
        foreach (var s in seals)
            RhinoApp.WriteLine($"      SEAL \"{s.Name}\" -> {s.RecordId}");
        var start = Math.Max(0, history.Entries.Length - 8);
        for (var i = start; i < history.Entries.Length; i++)
        {
            var e = history.Entries[i];
            var sealName = SealStore.NameFor(SandboxId, e.RecordId);
            var mark = string.IsNullOrEmpty(sealName) ? "moment" : $"SEAL {sealName}";
            RhinoApp.WriteLine($"      {mark}  {e.RecordId}  {e.Label ?? e.Tool ?? "?"}");
        }
        RhinoApp.WriteLine("  History panel: Seals tab (named tips) · Moments tab (every edit). ↑↓ to scrub.");
    }

    internal static void ZoomToObject(RhinoDoc doc, Guid objectId)
    {
        var obj = doc.Objects.FindId(objectId);
        if (obj?.Geometry is null) return;
        var box = obj.Geometry.GetBoundingBox(true);
        if (!box.IsValid) return;
        box.Inflate(box.Diagonal.Length * 0.4 + 2);
        foreach (var view in doc.Views)
        {
            try { view.ActiveViewport.ZoomBoundingBox(box); } catch { /* ignore */ }
        }
    }

    internal void HoldForInspection()
    {
        KeepForInspection = true;
        ManualSessionInspectHold.Save(new ManualSessionInspectHold.State
        {
            DocSerial = _doc.RuntimeSerialNumber,
            SandboxId = SandboxId,
            ObjectIds = _createdObjectIds.ToArray(),
            PriorProjectId = _priorProjectId,
            PriorTimelineId = _priorTimelineId,
            PriorTimelineHead = _priorTimelineHead,
            PriorGenesis = _priorGenesis,
            PriorSynced = _priorSynced,
            PriorViewing = _priorViewing,
            PriorLanded = _priorLanded,
            PriorActor = _priorActor,
            PriorConnectedPath = _priorConnectedPath,
            PriorSheetId = _priorSheetId,
            PriorSheetPath = _priorSheetPath,
            PriorSuppress = _priorSuppress,
        });
    }

    internal IReadOnlyList<SealStore.Entry> Seals() =>
        SealStore.ForProject(SandboxId);

    internal Point3d? ObjectCenter(Guid objectId)
    {
        var snap = Snapshot(objectId);
        return snap?.Center;
    }

    internal ManualGeometrySnapshot? Snapshot(Guid objectId) =>
        ManualGeometrySnapshot.FromObject(_doc.Objects.FindId(objectId));

    internal double PositionTolerance => ManualSessionGeometry.PositionTolerance(_doc);

    internal double SizeTolerance => ManualSessionGeometry.SizeTolerance(_doc);

    internal LandService.LandResult LandTo(string recordId)
    {
        var land = LandService.ApplySpatial(_doc, _session, _client, recordId, force: true);
        _doc.Views.Redraw();
        return land;
    }

    internal EchoHistory.ShowResult TravelCommit(string recordId, string label = "") =>
        EchoHistory.Show(
            _doc,
            _session,
            recordId,
            EchoHistory.ShowMode.Commit,
            label: label);

    internal ManualCaseResult AssertGeometryExact(
        string assertion,
        ManualGeometrySnapshot? expected,
        ManualGeometrySnapshot? actual,
        string? recordId = null,
        string? sealName = null)
    {
        if (expected is null || actual is null)
        {
            return ManualCaseResult.GeometryFail(
                assertion,
                expected?.FormatCompact() ?? "null",
                actual?.FormatCompact() ?? "null",
                "missing snapshot",
                recordId,
                sealName);
        }

        var cmp = expected.Value.Compare(actual.Value, PositionTolerance, SizeTolerance);
        return cmp.Pass
            ? ManualCaseResult.GeometryPass(assertion, cmp.Detail, recordId, sealName)
            : ManualCaseResult.GeometryFail(
                assertion,
                expected.Value.FormatCompact(),
                actual.Value.FormatCompact(),
                cmp.Detail,
                recordId,
                sealName,
                cmp.CenterDistance,
                cmp.DiagonalDelta,
                cmp.VolumeDelta);
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        if (KeepForInspection)
        {
            RhinoApp.WriteLine(
                "Manual session test: drawing + History left open. "
                + "Scrub Seals / Moments, then run OooManualSessionCleanup.");
            return;
        }

        RestoreAndCleanup();
    }

    internal void RestoreAndCleanup()
    {
        try { EchoHistory.Clear(_doc, _session); } catch { /* ignore */ }

        foreach (var id in _createdObjectIds)
        {
            try { _doc.Objects.Delete(id, true); } catch { /* ignore */ }
        }

        _createdObjectIds.Clear();
        _doc.Views.Redraw();

        _session.ProjectId = _priorProjectId;
        _session.TimelineId = string.IsNullOrEmpty(_priorTimelineId) ? "tl_main" : _priorTimelineId!;
        _session.TimelineHead = _priorTimelineHead;
        _session.GenesisRecordId = _priorGenesis;
        _session.SyncedRecordId = _priorSynced;
        _session.ViewingRecordId = _priorViewing;
        _session.LandedRecordId = _priorLanded;
        _session.Actor = string.IsNullOrEmpty(_priorActor) ? Environment.UserName : _priorActor;
        _session.ConnectedDocumentPath = _priorConnectedPath;
        _session.EchoSheetId = _priorSheetId;
        _session.EchoSheetPath = _priorSheetPath;
        _session.SuppressCapture = _priorSuppress;
        _session.HistoryPreviewActive = false;

        if (!string.IsNullOrEmpty(_priorProjectId))
            VaultReachability.MarkReachableOk(_priorProjectId!);

        HistoryPanelHost.RefreshNowForSessionTest();
        RhinoApp.WriteLine("Manual session test: restored prior vault binding.");
    }

    internal void RestoreFromHold(IReadOnlyList<Guid> extraIds)
    {
        foreach (var id in extraIds)
        {
            if (!_createdObjectIds.Contains(id))
                _createdObjectIds.Add(id);
        }
        KeepForInspection = false;
        RestoreAndCleanup();
    }
}

internal readonly struct ManualCaseResult
{
    internal ManualCaseResult(
        string name,
        bool pass,
        string detail,
        bool geometryExact = false,
        string? recordId = null,
        string? sealName = null,
        string? expected = null,
        string? actual = null,
        double? centerDrift = null,
        double? diagonalDrift = null,
        double? volumeDrift = null)
    {
        Name = name;
        Pass = pass;
        Detail = detail;
        GeometryExact = geometryExact;
        RecordId = recordId;
        SealName = sealName;
        Expected = expected;
        Actual = actual;
        CenterDrift = centerDrift;
        DiagonalDrift = diagonalDrift;
        VolumeDrift = volumeDrift;
    }

    internal string Name { get; }
    internal bool Pass { get; }
    internal string Detail { get; }
    internal bool GeometryExact { get; }
    internal string? RecordId { get; }
    internal string? SealName { get; }
    internal string? Expected { get; }
    internal string? Actual { get; }
    internal double? CenterDrift { get; }
    internal double? DiagonalDrift { get; }
    internal double? VolumeDrift { get; }

    internal static ManualCaseResult General(string name, bool pass, string detail) =>
        new(name, pass, detail);

    internal static ManualCaseResult GeometryPass(
        string name,
        string detail,
        string? recordId = null,
        string? sealName = null) =>
        new(name, true, detail, geometryExact: true, recordId: recordId, sealName: sealName);

    internal static ManualCaseResult GeometryFail(
        string name,
        string expected,
        string actual,
        string detail,
        string? recordId = null,
        string? sealName = null,
        double? centerDrift = null,
        double? diagonalDrift = null,
        double? volumeDrift = null) =>
        new(
            name,
            false,
            detail,
            geometryExact: true,
            recordId: recordId,
            sealName: sealName,
            expected: expected,
            actual: actual,
            centerDrift: centerDrift,
            diagonalDrift: diagonalDrift,
            volumeDrift: volumeDrift);
}

/// <summary>Keeps sandbox + drawing after OooManualSessionTest so you can scrub History.</summary>
internal static class ManualSessionInspectHold
{
    internal sealed class State
    {
        internal uint DocSerial { get; set; }
        internal string SandboxId { get; set; } = "";
        internal Guid[] ObjectIds { get; set; } = Array.Empty<Guid>();
        internal string? PriorProjectId { get; set; }
        internal string? PriorTimelineId { get; set; }
        internal string? PriorTimelineHead { get; set; }
        internal string? PriorGenesis { get; set; }
        internal string? PriorSynced { get; set; }
        internal string? PriorViewing { get; set; }
        internal string? PriorLanded { get; set; }
        internal string PriorActor { get; set; } = "";
        internal string? PriorConnectedPath { get; set; }
        internal string? PriorSheetId { get; set; }
        internal string? PriorSheetPath { get; set; }
        internal bool PriorSuppress { get; set; }
    }

    internal static State? Current { get; private set; }

    internal static void Save(State state) => Current = state;

    internal static bool TryCleanup(RhinoDoc doc)
    {
        var hold = Current;
        if (hold is null)
        {
            RhinoApp.WriteLine("No session-test drawing to clean up.");
            return false;
        }

        if (doc.RuntimeSerialNumber != hold.DocSerial)
        {
            RhinoApp.WriteLine("Open the same document that ran OooManualSessionTest.");
            return false;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        try { EchoHistory.Clear(doc, session); } catch { /* ignore */ }

        foreach (var id in hold.ObjectIds)
        {
            try { doc.Objects.Delete(id, true); } catch { /* ignore */ }
        }

        session.ProjectId = hold.PriorProjectId;
        session.TimelineId = string.IsNullOrEmpty(hold.PriorTimelineId) ? "tl_main" : hold.PriorTimelineId!;
        session.TimelineHead = hold.PriorTimelineHead;
        session.GenesisRecordId = hold.PriorGenesis;
        session.SyncedRecordId = hold.PriorSynced;
        session.ViewingRecordId = hold.PriorViewing;
        session.LandedRecordId = hold.PriorLanded;
        session.Actor = string.IsNullOrEmpty(hold.PriorActor) ? Environment.UserName : hold.PriorActor;
        session.ConnectedDocumentPath = hold.PriorConnectedPath;
        session.EchoSheetId = hold.PriorSheetId;
        session.EchoSheetPath = hold.PriorSheetPath;
        session.SuppressCapture = hold.PriorSuppress;
        session.HistoryPreviewActive = false;

        if (!string.IsNullOrEmpty(hold.PriorProjectId))
            VaultReachability.MarkReachableOk(hold.PriorProjectId!);

        doc.Views.Redraw();
        HistoryPanelHost.RefreshNowForSessionTest();
        Current = null;
        RhinoApp.WriteLine("Session-test drawing removed. Prior vault restored.");
        return true;
    }
}
