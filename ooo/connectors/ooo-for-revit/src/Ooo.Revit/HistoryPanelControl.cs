using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Autodesk.Revit.UI;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Dockable / embedded OOO history panel with preview scrub.</summary>
public sealed class HistoryPanelControl : UserControl
{
    private UIDocument? _uiDoc;
    private string _docKey = "";
    private bool _suppressPreview;

    private readonly ListView _list = new();
    private readonly ScrollViewer _scroll = new() { VerticalScrollBarVisibility = ScrollBarVisibility.Visible };
    private readonly TextBlock _version = new()
    {
        Margin = new Thickness(0, 0, 0, 4),
        FontSize = 11,
        Foreground = Brushes.Gray,
    };
    private readonly TextBlock _hint = new()
    {
        Text = "Click a row or ▲▼ to preview on canvas. Only elements that existed at that step are shown.",
        TextWrapping = TextWrapping.Wrap,
        Margin = new Thickness(0, 0, 0, 6),
        FontSize = 11,
        Foreground = Brushes.DimGray,
    };
    private readonly TextBlock _status = new() { TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 8, 0, 0) };
    private readonly Button _connect = new() { Content = "Connect", Margin = new Thickness(0, 0, 6, 0) };
    private readonly Button _disconnect = new() { Content = "Disconnect", Margin = new Thickness(0, 0, 6, 0) };
    private readonly Button _refresh = new() { Content = "Refresh", Margin = new Thickness(0, 0, 6, 0) };
    private readonly Button _scrollUp = new() { Content = "\u25B2", Width = 28, Margin = new Thickness(0, 0, 4, 0), ToolTip = "Previous step (preview)" };
    private readonly Button _scrollDown = new() { Content = "\u25BC", Width = 28, Margin = new Thickness(0, 0, 6, 0), ToolTip = "Next step (preview)" };
    private readonly Button _land = new() { Content = "Land here", Margin = new Thickness(0, 0, 6, 0) };
    private readonly Button _landHead = new() { Content = "Latest", Margin = new Thickness(0, 0, 6, 0), ToolTip = "Preview the newest state" };

    private List<HistoryRow> _rows = new();

    public HistoryPanelControl()
    {
        _version.Text = OooRevitPluginInfo.StatusPrefix;
        _land.Visibility = OooRevitFeature.LandEnabled ? Visibility.Visible : Visibility.Collapsed;
        _landHead.Visibility = OooRevitFeature.LandEnabled ? Visibility.Visible : Visibility.Collapsed;
        _hint.Visibility = OooRevitFeature.LandEnabled ? Visibility.Visible : Visibility.Collapsed;

        _connect.Click += (_, _) => RunConnect();
        _disconnect.Click += (_, _) => RunDisconnect();
        _refresh.Click += (_, _) => Refresh();
        _scrollUp.Click += (_, _) => ScrollHistory(-1);
        _scrollDown.Click += (_, _) => ScrollHistory(1);
        _land.Click += (_, _) => LandSelected(commit: true);
        _landHead.Click += (_, _) => PreviewHead();
        _list.SelectionChanged += (_, _) => OnRowSelected();

        var buttons = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 0, 0, 4) };
        buttons.Children.Add(_connect);
        buttons.Children.Add(_disconnect);
        buttons.Children.Add(_refresh);
        buttons.Children.Add(_scrollUp);
        buttons.Children.Add(_scrollDown);
        buttons.Children.Add(_land);
        buttons.Children.Add(_landHead);

        var header = new StackPanel();
        header.Children.Add(_version);
        header.Children.Add(_hint);
        header.Children.Add(buttons);

        var grid = new GridView();
        grid.Columns.Add(new GridViewColumn { Header = "Time", DisplayMemberBinding = new System.Windows.Data.Binding("Time"), Width = 72 });
        grid.Columns.Add(new GridViewColumn { Header = "Label", DisplayMemberBinding = new System.Windows.Data.Binding("Label"), Width = 140 });
        grid.Columns.Add(new GridViewColumn { Header = "Mark", DisplayMemberBinding = new System.Windows.Data.Binding("Mark"), Width = 36 });
        _list.View = grid;
        ScrollViewer.SetVerticalScrollBarVisibility(_list, ScrollBarVisibility.Auto);
        _scroll.Content = _list;

        var root = new DockPanel { Margin = new Thickness(8) };
        DockPanel.SetDock(header, Dock.Top);
        DockPanel.SetDock(_status, Dock.Bottom);
        root.Children.Add(header);
        root.Children.Add(_status);
        root.Children.Add(_scroll);
        Content = root;
    }

    public void Bind(UIDocument? uiDoc)
    {
        _uiDoc = uiDoc;
        _docKey = uiDoc is null
            ? ""
            : DocumentSession.DocumentKey(uiDoc.Document.PathName, uiDoc.Document.Title);
        Refresh();
    }

    public void RefreshFromHost() => Refresh();

    private void RunConnect()
    {
        if (_uiDoc is null) return;
        _connect.IsEnabled = false;
        _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - connecting…";
        try
        {
            ConnectService.Connect(_uiDoc.Document);
        }
        finally
        {
            _connect.IsEnabled = true;
        }
    }

    private void RunDisconnect()
    {
        var session = DocumentSession.ForDocument(_docKey);
        session.ProjectId = null;
        session.ConnectedDocumentPath = null;
        session.TimelineHead = null;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;
        if (_uiDoc is not null)
            RevitPreviewVisibility.ClearPreview(_uiDoc.Document, session);
        _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - disconnected.";
        Refresh();
    }

    private void ScrollHistory(int delta)
    {
        if (_rows.Count == 0) return;

        var idx = _list.SelectedIndex;
        if (idx < 0) idx = delta > 0 ? _rows.Count - 1 : 0;
        else idx = Math.Max(0, Math.Min(_rows.Count - 1, idx + delta));

        _suppressPreview = false;
        _list.SelectedIndex = idx;
        _list.Focus();
        if (_list.SelectedItem is not null)
            _list.ScrollIntoView(_list.SelectedItem);
    }

    private void OnRowSelected()
    {
        if (_suppressPreview) return;
        if (_list.SelectedItem is not HistoryRow row) return;

        var session = DocumentSession.ForDocument(_docKey);
        session.ViewingRecordId = row.RecordId;

        if (!OooRevitFeature.LandEnabled || _uiDoc is null)
        {
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - selected {ShortId(row.RecordId)}: {row.Label}";
            return;
        }

        PreviewAt(row.RecordId, row.Label);
    }

    private void PreviewHead()
    {
        var session = DocumentSession.ForDocument(_docKey);
        if (string.IsNullOrEmpty(session.TimelineHead))
        {
            _status.Text = "No timeline head.";
            return;
        }

        SelectRowByRecordId(session.TimelineHead);
        PreviewAt(session.TimelineHead, "Latest");
    }

    private void LandSelected(bool commit)
    {
        if (_list.SelectedItem is not HistoryRow row)
        {
            _status.Text = "Select a history row first.";
            return;
        }

        ApplyAt(row.RecordId, row.Label, previewOnly: !commit);
    }

    private void PreviewAt(string recordId, string label)
    {
        ApplyAt(recordId, label, previewOnly: true);
    }

    private void ApplyAt(string recordId, string label, bool previewOnly)
    {
        if (!OooRevitFeature.LandEnabled)
        {
            _status.Text = "Land/preview is off - set OOO_MVP1B=1 or use Esi.";
            return;
        }

        if (_uiDoc is null) return;

        var session = DocumentSession.ForDocument(_docKey);
        var result = LandService.ApplySpatial(_uiDoc.Document, session, recordId, previewOnly);
        _status.Text = result.Ok
            ? FormatApplyStatus(label, result, previewOnly)
            : $"{(previewOnly ? "Preview" : "Land")} failed: {result.Error}";
        RefreshMarks(session);
    }

    private static string FormatApplyStatus(string label, LandService.LandResult result, bool previewOnly)
    {
        if (previewOnly)
        {
            return result.Applied > 0
                ? $"{OooRevitPluginInfo.StatusPrefix} - preview: {label} ({result.Applied} updated)"
                : $"{OooRevitPluginInfo.StatusPrefix} - preview: {label}";
        }

        return $"Landed @ {ShortId(result.RecordId)} - {result.Applied} element(s) updated.";
    }

    private void Refresh()
    {
        if (string.IsNullOrEmpty(_docKey))
        {
            _rows = new List<HistoryRow>();
            _list.ItemsSource = null;
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - open a document.";
            return;
        }

        var session = DocumentSession.ForDocument(_docKey);
        var client = OooRevitApplication.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.ProjectId))
        {
            _rows = new List<HistoryRow>();
            _list.ItemsSource = null;
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - not connected. Click Connect or edit geometry.";
            return;
        }

        try
        {
            var project = client.GetProjectAsync(session.ProjectId!).GetAwaiter().GetResult();
            var timelines = project.Timelines is { Length: > 0 }
                ? project.Timelines
                : new[] { new TimelineSummary { Id = session.TimelineId, Head = null } };
            var merged = new List<HistoryEntry>();
            string? writeHead = null;
            foreach (var tl in timelines)
            {
                if (string.IsNullOrWhiteSpace(tl.Id)) continue;
                try
                {
                    var slice = client.GetHistoryAsync(session.ProjectId!, tl.Id).GetAwaiter().GetResult();
                    if (slice.Entries is { Length: > 0 })
                        merged.AddRange(slice.Entries);
                    if (string.Equals(tl.Id, session.TimelineId, StringComparison.Ordinal))
                        writeHead = slice.TimelineHead;
                }
                catch
                {
                    // One missing line must not hide the rest of the vault.
                }
            }
            if (merged.Count == 0)
            {
                var history = client.GetHistoryAsync(session.ProjectId!, session.TimelineId).GetAwaiter().GetResult();
                merged.AddRange(history.Entries);
                writeHead = history.TimelineHead;
            }
            session.TimelineHead = writeHead ?? session.TimelineHead;
            _rows = merged.Select(e => new HistoryRow
            {
                RecordId = e.RecordId,
                Time = FormatTimestamp(e.Timestamp),
                Label = string.IsNullOrWhiteSpace(e.Label) ? e.RecordId : e.Label!,
                Actor = e.Actor,
                IsHead = e.RecordId == session.TimelineHead,
            }).Reverse().ToList();

            RefreshMarks(session);
            _suppressPreview = true;
            _list.ItemsSource = _rows;
            if (!string.IsNullOrEmpty(session.ViewingRecordId))
                SelectRowByRecordId(session.ViewingRecordId);
            _suppressPreview = false;

            if (!string.IsNullOrWhiteSpace(session.StatusHint))
            {
                _status.Text = session.StatusHint;
                session.StatusHint = null;
            }
            else
            {
                _status.Text =
                    $"{OooRevitPluginInfo.StatusPrefix} - {_rows.Count} record(s), head: {ShortId(session.TimelineHead)}, project: {ShortId(session.ProjectId)}";
            }
        }
        catch (Exception ex)
        {
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - refresh failed: {ex.Message}";
        }
    }

    private void RefreshMarks(DocumentSession session)
    {
        foreach (var row in _rows)
        {
            row.Mark = row.RecordId == session.TimelineHead
                ? "*"
                : row.RecordId == session.ViewingRecordId
                    ? ">"
                    : row.RecordId == session.LandedRecordId
                        ? "@"
                        : "";
        }

        _list.Items.Refresh();
    }

    private void SelectRowByRecordId(string recordId)
    {
        for (var i = 0; i < _rows.Count; i++)
        {
            if (!string.Equals(_rows[i].RecordId, recordId, StringComparison.Ordinal)) continue;
            _list.SelectedIndex = i;
            _list.ScrollIntoView(_rows[i]);
            return;
        }
    }

    private static string ShortId(string? id) =>
        string.IsNullOrEmpty(id) ? "-" : id.Length > 12 ? id.Substring(id.Length - 12) : id;

    private static string FormatTimestamp(string ts)
    {
        if (DateTime.TryParse(ts, out var dt))
            return dt.ToLocalTime().ToString("HH:mm:ss");
        return ts;
    }
}

internal sealed class HistoryRow
{
    public string RecordId { get; set; } = "";
    public string Time { get; set; } = "";
    public string Label { get; set; } = "";
    public string Actor { get; set; } = "";
    public string Mark { get; set; } = "";
    public bool IsHead { get; set; }
}
