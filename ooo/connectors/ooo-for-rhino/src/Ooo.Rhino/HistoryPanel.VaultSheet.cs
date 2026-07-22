using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>History panel Vault / Sheet switcher (same vault, many sheets).</summary>
public partial class HistoryPanel
{
    private readonly DropDown _vault = new()
    {
        ToolTip =
            "Vault (many sheets). Pick an existing Esi vault or stay on this one. "
            + "OooConnect creates a vault for a new sheet.",
    };
    private readonly DropDown _sheet = new()
    {
        ToolTip =
            "Sheet under this vault (local .3dm). Opens another sheet in a new Rhino window "
            + "so this canvas stays untouched (geometry hard lock).",
    };

    private bool _suppressVault;
    private bool _suppressSheet;
    private const string SheetCurrentKey = "__current_sheet__";
    private static readonly object LinkedVaultCacheGate = new();
    private static List<(string Id, string Title)> _linkedVaultCache = new();
    private static DateTime _linkedVaultCacheAt = DateTime.MinValue;

    private StackLayout BuildVaultSheetRow()
    {
        _vault.SelectedKeyChanged += (_, _) => OnVaultChanged();
        _sheet.SelectedKeyChanged += (_, _) => OnSheetChanged();
        return new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items =
            {
                new Label { Text = "Vault:" },
                _vault,
                new Label { Text = "Sheet:" },
                _sheet,
            },
        };
    }

    private void PopulateVaultAndSheets(DocumentSession session)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var docPath = doc?.Path;

        try
        {
            _suppressVault = true;
            _vault.Items.Clear();

            var currentVault = session.ProjectId;
            var seen = new HashSet<string>(StringComparer.Ordinal);

            void AddVault(string id, string title)
            {
                if (string.IsNullOrWhiteSpace(id) || !seen.Add(id)) return;
                var shortId = BranchService.ShortVaultId(id);
                var label = string.IsNullOrWhiteSpace(title)
                    ? shortId
                    : $"{title.Trim()} ({shortId})";
                _vault.Items.Add(new ListItem { Key = id, Text = label });
            }

            if (!string.IsNullOrEmpty(currentVault))
            {
                string title;
                if (doc is not null)
                    title = ConnectService.VaultTitleFromDocument(doc);
                else
                    title = Path.GetFileNameWithoutExtension(docPath ?? "") ?? "This vault";
                if (string.IsNullOrWhiteSpace(title))
                    title = "This vault";
                AddVault(currentVault, title);
            }

            if (EsiPlatformClient.IsConfigured)
            {
                foreach (var (id, title) in GetLinkedVaultChoices())
                    AddVault(id, title);
            }

            if (_vault.Items.Count == 0)
            {
                _vault.Items.Add(new ListItem
                {
                    Key = "",
                    Text = "Not connected - OooConnect",
                });
                _vault.SelectedKey = "";
            }
            else if (!string.IsNullOrEmpty(currentVault) && seen.Contains(currentVault))
            {
                _vault.SelectedKey = currentVault;
            }
            else if (_vault.Items[0] is ListItem first)
            {
                _vault.SelectedKey = first.Key;
            }
        }
        finally
        {
            _suppressVault = false;
        }

        try
        {
            _suppressSheet = true;
            _sheet.Items.Clear();

            var vaultId = session.ProjectId;
            if (string.IsNullOrWhiteSpace(docPath))
            {
                _sheet.Items.Add(new ListItem
                {
                    Key = SheetCurrentKey,
                    Text = "This sheet (unsaved)",
                });
                _sheet.SelectedKey = SheetCurrentKey;
            }
            else
            {
                var sheets = VaultAnchor.FindLocalSheets(docPath, vaultId);
                var currentFull = Path.GetFullPath(docPath);
                var foundCurrent = false;
                foreach (var s in sheets)
                {
                    var isCurrent = string.Equals(s.Path, currentFull, StringComparison.OrdinalIgnoreCase);
                    if (isCurrent) foundCurrent = true;
                    _sheet.Items.Add(new ListItem
                    {
                        Key = s.Path,
                        Text = isCurrent ? $"{s.Label} · open" : s.Label,
                    });
                }

                if (!foundCurrent)
                {
                    _sheet.Items.Insert(0, new ListItem
                    {
                        Key = currentFull,
                        Text = $"{Path.GetFileName(currentFull)} · open",
                    });
                }

                _sheet.SelectedKey = currentFull;
            }

            if (_sheet.Items.Count == 0)
            {
                _sheet.Items.Add(new ListItem
                {
                    Key = SheetCurrentKey,
                    Text = "This sheet",
                });
                _sheet.SelectedKey = SheetCurrentKey;
            }
        }
        finally
        {
            _suppressSheet = false;
        }
    }

    private static List<(string Id, string Title)> GetLinkedVaultChoices()
    {
        lock (LinkedVaultCacheGate)
        {
            if ((DateTime.UtcNow - _linkedVaultCacheAt).TotalSeconds < 45
                && _linkedVaultCache.Count > 0)
                return _linkedVaultCache;
        }

        try
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            var linked = gate.Session?.LinkedVaults;
            var next = new List<(string Id, string Title)>();
            if (linked is { Length: > 0 })
            {
                foreach (var v in linked)
                {
                    if (string.IsNullOrWhiteSpace(v.VaultId)) continue;
                    next.Add((
                        v.VaultId,
                        string.IsNullOrWhiteSpace(v.Title) ? "Untitled vault" : v.Title!.Trim()));
                }
            }

            lock (LinkedVaultCacheGate)
            {
                _linkedVaultCache = next;
                _linkedVaultCacheAt = DateTime.UtcNow;
                return _linkedVaultCache;
            }
        }
        catch
        {
            lock (LinkedVaultCacheGate)
                return _linkedVaultCache;
        }
    }

    private void OnVaultChanged()
    {
        if (_suppressVault) return;
        if (_vault.SelectedKey is not { Length: > 0 } vaultId) return;

        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
            return;

        _status.Text = $"Opening vault {BranchService.ShortVaultId(vaultId)} on this sheet…";
        var result = ConnectService.Connect(doc, projectIdOverride: vaultId, quiet: false);
        if (result != Result.Success)
        {
            _status.Text = "Could not switch vault on this sheet.";
            PopulateVaultAndSheets(session);
            return;
        }

        _status.Text =
            $"Vault {BranchService.ShortVaultId(vaultId)} on this sheet. "
            + "Geometry unchanged. Save the .3dm to keep the binding.";
        RefreshHistory();
    }

    private void OnSheetChanged()
    {
        if (_suppressSheet) return;
        if (_sheet.SelectedKey is not { Length: > 0 } key) return;
        if (string.Equals(key, SheetCurrentKey, StringComparison.Ordinal)) return;

        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var currentPath = doc?.Path;
        if (!string.IsNullOrWhiteSpace(currentPath))
        {
            try
            {
                if (string.Equals(
                        Path.GetFullPath(currentPath),
                        Path.GetFullPath(key),
                        StringComparison.OrdinalIgnoreCase))
                    return;
            }
            catch
            {
                // Fall through to open.
            }
        }

        if (!File.Exists(key))
        {
            _status.Text = "Sheet file missing on disk.";
            PopulateVaultAndSheets(DocumentSession.ForDocument(_docSerial));
            return;
        }

        if (!TryLaunchRhinoForSheet(key))
        {
            _status.Text = "Could not open sheet in a new Rhino. Open the .3dm manually.";
            PopulateVaultAndSheets(DocumentSession.ForDocument(_docSerial));
            return;
        }

        _status.Text =
            $"Opened sheet {Path.GetFileName(key)} in a new Rhino. "
            + "This canvas unchanged (geometry hard lock).";
        PopulateVaultAndSheets(DocumentSession.ForDocument(_docSerial));
    }

    private static bool TryLaunchRhinoForSheet(string sheetPath)
    {
        try
        {
            var dir = RhinoApp.GetExecutableDirectory();
            var exe = Path.Combine(dir.FullName, "Rhino.exe");
            if (!File.Exists(exe))
                exe = Path.Combine(dir.FullName, "Rhino8.exe");
            if (!File.Exists(exe))
                return false;

            Process.Start(new ProcessStartInfo
            {
                FileName = exe,
                Arguments = $"\"{sheetPath}\"",
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }
}
