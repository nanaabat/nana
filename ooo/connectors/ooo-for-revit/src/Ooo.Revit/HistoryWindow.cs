using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Autodesk.Revit.UI;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>MVP 1A history list with MVP 1B land controls.</summary>
public sealed class HistoryWindow : Window
{
    private readonly string _docKey;
    private readonly UIDocument _uiDoc;
    private readonly ListView _list = new();
    private readonly ScrollViewer _scroll = new() { VerticalScrollBarVisibility = ScrollBarVisibility.Visible };
    private readonly TextBlock _version = new()
    {
        Margin = new Thickness(0, 0, 0, 6),
        FontSize = 11,
        Foreground = Brushes.Gray,
    };
    private readonly TextBlock _status = new() { TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 8, 0, 0) };
    private readonly Button _connect = new() { Content = "Connect", Margin = new Thickness(0, 0, 8, 0), ToolTip = "Bind this .rvt to OOO memory (OooConnect)" };
    private readonly Button _disconnect = new() { Content = "Disconnect", Margin = new Thickness(0, 0, 8, 0) };
    private readonly Button _refresh = new() { Content = "Refresh", Margin = new Thickness(0, 0, 8, 0) };
    private readonly Button _scrollUp = new() { Content = "\u25B2", Width = 28, Margin = new Thickness(0, 0, 4, 0), ToolTip = "Scroll up" };
    private readonly Button _scrollDown = new() { Content = "\u25BC", Width = 28, Margin = new Thickness(0, 0, 8, 0), ToolTip = "Scroll down" };
    private readonly Button _land = new() { Content = "Land here", Margin = new Thickness(0, 0, 8, 0) };
    private readonly Button _landHead = new() { Content = "Latest", Margin = new Thickness(0, 0, 8, 0) };

    private List<HistoryRow> _rows = new();

    public HistoryWindow(UIDocument uiDoc)
    {
        _uiDoc = uiDoc;
        _docKey = DocumentSession.DocumentKey(uiDoc.Document.PathName, uiDoc.Document.Title);

        Title = OooRevitPluginInfo.WindowTitle;
        Width = 460;
        Height = 540;
        Background = Brushes.WhiteSmoke;

        _version.Text = OooRevitPluginInfo.StatusPrefix;
        _land.Visibility = OooRevitFeature.LandEnabled ? Visibility.Visible : Visibility.Collapsed;
        _landHead.Visibility = OooRevitFeature.LandEnabled ? Visibility.Visible : Visibility.Collapsed;

        _connect.Click += (_, _) => RunConnect();
        _disconnect.Click += (_, _) => RunDisconnect();
        _refresh.Click += (_, _) => Refresh();
        _scrollUp.Click += (_, _) => ScrollHistory(-1);
        _scrollDown.Click += (_, _) => ScrollHistory(1);
        _land.Click += (_, _) => LandSelected();
        _landHead.Click += (_, _) => LandHead();
        _list.SelectionChanged += (_, _) => UpdateStatusSelection();

        var buttons = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(8, 8, 8, 0) };
        buttons.Children.Add(_connect);
        buttons.Children.Add(_disconnect);
        buttons.Children.Add(_refresh);
        buttons.Children.Add(_scrollUp);
        buttons.Children.Add(_scrollDown);
        buttons.Children.Add(_land);
        buttons.Children.Add(_landHead);

        var header = new StackPanel { Margin = new Thickness(8, 0, 8, 0) };
        header.Children.Add(_version);
        header.Children.Add(buttons);

        var grid = new GridView();
        grid.Columns.Add(new GridViewColumn { Header = "Time", DisplayMemberBinding = new System.Windows.Data.Binding("Time"), Width = 130 });
        grid.Columns.Add(new GridViewColumn { Header = "Label", DisplayMemberBinding = new System.Windows.Data.Binding("Label"), Width = 180 });
        grid.Columns.Add(new GridViewColumn { Header = "Actor", DisplayMemberBinding = new System.Windows.Data.Binding("Actor"), Width = 80 });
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
        Loaded += (_, _) => Refresh();
    }

    public void RefreshFromHost() => Refresh();

    private void RunConnect()
    {
        var ok = ConnectService.Connect(_uiDoc.Document, quiet: false);
        _status.Text = ok
            ? $"{OooRevitPluginInfo.StatusPrefix} - connected."
            : $"{OooRevitPluginInfo.StatusPrefix} - connect failed (see dialog).";
        Refresh();
    }

    private void RunDisconnect()
    {
        var session = DocumentSession.ForDocument(_docKey);
        session.ProjectId = null;
        session.ConnectedDocumentPath = null;
        session.TimelineHead = null;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;
        _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - disconnected.";
        Refresh();
    }

    private void ScrollHistory(int delta)
    {
        if (_rows.Count == 0) return;

        var idx = _list.SelectedIndex;
        if (idx < 0) idx = delta > 0 ? 0 : _rows.Count - 1;
        else idx = Math.Max(0, Math.Min(_rows.Count - 1, idx + delta));

        _list.SelectedIndex = idx;
        _list.Focus();
        if (_list.SelectedItem is not null)
            _list.ScrollIntoView(_list.SelectedItem);

        _scroll.ScrollToVerticalOffset(Math.Max(0, _scroll.VerticalOffset + (delta * 24)));
    }

    private void Refresh()
    {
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
            var history = client.GetHistoryAsync(session.ProjectId!, session.TimelineId).GetAwaiter().GetResult();
            session.TimelineHead = history.TimelineHead;
            _rows = history.Entries.Select(e => new HistoryRow
            {
                RecordId = e.RecordId,
                Time = FormatTimestamp(e.Timestamp),
                Label = string.IsNullOrWhiteSpace(e.Label) ? e.RecordId : e.Label!,
                Actor = e.Actor,
                IsHead = e.RecordId == history.TimelineHead,
            }).Reverse().ToList();

            _list.ItemsSource = _rows;
            _status.Text =
                $"{OooRevitPluginInfo.StatusPrefix} - {_rows.Count} record(s), head: {ShortId(history.TimelineHead)}, project: {ShortId(session.ProjectId)}";
        }
        catch (Exception ex)
        {
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - refresh failed: {ex.Message}";
        }
    }

    private void LandSelected()
    {
        if (_list.SelectedItem is not HistoryRow row)
        {
            _status.Text = "Select a history row first.";
            return;
        }

        LandAt(row.RecordId);
    }

    private void LandHead()
    {
        var session = DocumentSession.ForDocument(_docKey);
        if (string.IsNullOrEmpty(session.TimelineHead))
        {
            _status.Text = "No timeline head.";
            return;
        }

        LandAt(session.TimelineHead);
    }

    private void LandAt(string recordId)
    {
        if (!OooRevitFeature.LandEnabled)
        {
            _status.Text = "Land is off - set OOO_MVP1B=1.";
            return;
        }

        var session = DocumentSession.ForDocument(_docKey);
        var result = LandService.ApplySpatial(_uiDoc.Document, session, recordId);
        _status.Text = result.Ok
            ? $"Landed @ {ShortId(recordId)} - {result.Applied} element(s) updated."
            : $"Land failed: {result.Error}";
        Refresh();
    }

    private void UpdateStatusSelection()
    {
        if (_list.SelectedItem is HistoryRow row)
        {
            var session = DocumentSession.ForDocument(_docKey);
            session.ViewingRecordId = row.RecordId;
            _status.Text = $"{OooRevitPluginInfo.StatusPrefix} - selected {ShortId(row.RecordId)}: {row.Label}";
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

    private sealed class HistoryRow
    {
        public string RecordId { get; set; } = "";
        public string Time { get; set; } = "";
        public string Label { get; set; } = "";
        public string Actor { get; set; } = "";
        public bool IsHead { get; set; }
    }
}

/// <summary>One modeless history window per open document.</summary>
public static class HistoryWindowHost
{
    private static readonly Dictionary<string, HistoryWindow> Windows = new(StringComparer.OrdinalIgnoreCase);

    public static void Show(UIDocument uiDoc)
    {
        var key = DocumentSession.DocumentKey(uiDoc.Document.PathName, uiDoc.Document.Title);
        if (!Windows.TryGetValue(key, out var window) || !window.IsLoaded)
        {
            window = new HistoryWindow(uiDoc);
            Windows[key] = window;
            window.Closed += (_, _) => Windows.Remove(key);
        }

        window.Show();
        window.Activate();
        window.RefreshFromHost();
    }

    public static void RefreshAll()
    {
        foreach (var window in Windows.Values.ToList())
            window.RefreshFromHost();
    }
}
