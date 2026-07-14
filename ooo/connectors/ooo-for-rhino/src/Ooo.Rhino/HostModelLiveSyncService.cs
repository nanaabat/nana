using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Live host-model sync without OooConnect: watch ~/.esi/host-model.json (Desk)
/// and soft-poll Esi session so Web account switches land in Rhino UI/gates.
/// </summary>
public static class HostModelLiveSyncService
{
    private static readonly TimeSpan SoftPollInterval = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan SoftPollFirst = TimeSpan.FromSeconds(20);
    private static readonly TimeSpan FileDebounce = TimeSpan.FromMilliseconds(400);

    private static Timer? _pollTimer;
    private static FileSystemWatcher? _watcher;
    private static Timer? _fileDebounce;
    private static int _running;
    private static string? _lastAppliedId;

    public static void Start()
    {
        if (_pollTimer is not null) return;
        _lastAppliedId = HostModelSelection.ActiveModelId;
        _pollTimer = new Timer(_ => SoftPoll(), null, SoftPollFirst, SoftPollInterval);
        TryStartFileWatcher();
    }

    public static void Stop()
    {
        _pollTimer?.Dispose();
        _pollTimer = null;
        _fileDebounce?.Dispose();
        _fileDebounce = null;
        if (_watcher is not null)
        {
            _watcher.EnableRaisingEvents = false;
            _watcher.Dispose();
            _watcher = null;
        }
    }

    private static void TryStartFileWatcher()
    {
        try
        {
            var path = HostModelSelection.PreferenceFilePath();
            var dir = Path.GetDirectoryName(path);
            var name = Path.GetFileName(path);
            if (string.IsNullOrWhiteSpace(dir) || string.IsNullOrWhiteSpace(name)) return;
            Directory.CreateDirectory(dir);
            _watcher = new FileSystemWatcher(dir, name)
            {
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName,
                IncludeSubdirectories = false,
            };
            _watcher.Changed += (_, _) => ScheduleFileApply();
            _watcher.Created += (_, _) => ScheduleFileApply();
            _watcher.Renamed += (_, _) => ScheduleFileApply();
            _watcher.EnableRaisingEvents = true;
        }
        catch
        {
            // watcher is best-effort (Desktop OneDrive locks, etc.)
        }
    }

    private static void ScheduleFileApply()
    {
        _fileDebounce?.Dispose();
        _fileDebounce = new Timer(_ =>
        {
            try
            {
                ApplyFromLocalFileThenMaybeAccount();
            }
            catch
            {
                // ignore
            }
        }, null, FileDebounce, Timeout.InfiniteTimeSpan);
    }

    private static void SoftPoll()
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            var before = HostModelSelection.ActiveModelId;
            var ok = EsiPlatformClient.RefreshHostModelFromAccountAsync().GetAwaiter().GetResult();
            if (!ok) return;
            var after = HostModelSelection.ActiveModelId;
            if (!string.Equals(before, after, StringComparison.OrdinalIgnoreCase)
                || !string.Equals(_lastAppliedId, after, StringComparison.OrdinalIgnoreCase))
            {
                _lastAppliedId = after;
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    HistoryPanelHost.RefreshHostModelUi();
                }));
            }
            else
            {
                _lastAppliedId = after;
            }
        }
        catch
        {
            // soft poll must never crash Rhino
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }

    private static void ApplyFromLocalFileThenMaybeAccount()
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            var local = HostModelSelection.PeekLocalPreference();
            var before = HostModelSelection.ActiveModelId;
            if (!string.IsNullOrWhiteSpace(local)
                && !string.Equals(local, before, StringComparison.OrdinalIgnoreCase)
                && HostModelSelection.Models.Count > 0)
            {
                if (HostModelSelection.TrySelectLocalOnly(local!, out _))
                {
                    _lastAppliedId = HostModelSelection.ActiveModelId;
                    RhinoApp.InvokeOnUiThread(new Action(() => HistoryPanelHost.RefreshHostModelUi()));
                    // Also pull account so Web→Desk→file stays consistent with server.
                    _ = Task.Run(async () =>
                    {
                        try
                        {
                            await EsiPlatformClient.RefreshHostModelFromAccountAsync().ConfigureAwait(false);
                            RhinoApp.InvokeOnUiThread(new Action(() => HistoryPanelHost.RefreshHostModelUi()));
                        }
                        catch
                        {
                            // ignore
                        }
                    });
                    return;
                }
            }

            // File changed but could not select locally — re-fetch account.
            var ok = EsiPlatformClient.RefreshHostModelFromAccountAsync().GetAwaiter().GetResult();
            if (!ok) return;
            if (!string.Equals(before, HostModelSelection.ActiveModelId, StringComparison.OrdinalIgnoreCase))
            {
                _lastAppliedId = HostModelSelection.ActiveModelId;
                RhinoApp.InvokeOnUiThread(new Action(() => HistoryPanelHost.RefreshHostModelUi()));
            }
        }
        catch
        {
            // ignore
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }
}
