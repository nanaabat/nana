using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>History panel Vault / Sheet switcher (same vault, many sheets).</summary>
public partial class HistoryPanel
{
    private readonly DropDown _esiHost = new()
    {
        ToolTip =
            "Esi host profile. Keep esi-test and tryesi signed in side by side. "
            + "Switching does not move vaults across Cores - Connect (dc) on the new host.",
        Width = 120,
    };
    private readonly DropDown _vault = new()
    {
        Width = 168,
        ToolTip =
            "Vault (many sheets). Name is the vault you are on. Pick another to switch. "
            + "Sheet is the dropdown beside it.",
    };
    private readonly DropDown _sheet = new()
    {
        Width = 148,
        ToolTip =
            "Sheet under this vault (local .3dm filename). Opens another sheet in a new Rhino window "
            + "so this canvas stays untouched (geometry hard lock).",
    };
    private readonly Label _vaultSheetDot = new()
    {
        Text = "·",
        ToolTip = "Vault name, then sheet name.",
    };
    private readonly Button _vaultRename = new()
    {
        Text = "Rename",
        ToolTip = "Rename vault display title only (does not rename .3dm files or folders).",
    };
    private readonly Button _vaultNew = new()
    {
        Text = "New",
        ToolTip = "Create a new vault and bind this sheet (sheet-only until Save or Link folder).",
    };
    private readonly Button _vaultLink = new()
    {
        Text = "Link…",
        ToolTip = "Link a local folder as this vault's home. Sheets bind on open/save.",
    };

    private bool _suppressVault;
    private bool _suppressSheet;
    private bool _suppressEsiHost;
    private int _vaultPopulateGen;
    private int _sheetPopulateGen;
    private const string SheetCurrentKey = "__current_sheet__";
    private static readonly object LinkedVaultCacheGate = new();
    private static List<(string Id, string Title)> _linkedVaultCache = new();
    private static DateTime _linkedVaultCacheAt = DateTime.MinValue;
    private static int _linkedVaultFetchPending;

    private StackLayout? _vaultSetupExtras;
    private StackLayout? _vaultPrimaryRow;

    private StackLayout BuildVaultSheetRow()
    {
        _esiHost.SelectedKeyChanged += (_, _) => OnEsiHostChanged();
        _vault.SelectedKeyChanged += (_, _) => OnVaultChanged();
        _sheet.SelectedKeyChanged += (_, _) => OnSheetChanged();
        _vaultRename.Click += (_, _) => OnVaultRename();
        _vaultNew.Click += (_, _) => OnVaultNew();
        _vaultLink.Click += (_, _) => OnVaultLink();
        PopulateEsiHostDropDown();

        // Compact identity: current vault name · sheet name (dropdowns, no Vault:/Sheet: labels).
        _vaultPrimaryRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items =
            {
                new StackLayoutItem(_vault, true),
                _vaultSheetDot,
                new StackLayoutItem(_sheet, true),
            },
        };
        _vaultSetupExtras = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 4,
            Visible = false,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            Items =
            {
                new StackLayout
                {
                    Orientation = Orientation.Horizontal,
                    Spacing = 6,
                    VerticalContentAlignment = VerticalAlignment.Center,
                    Items =
                    {
                        _modelChip,
                        _esiHost,
                        _vaultRename,
                        _vaultNew,
                        _vaultLink,
                    },
                },
            },
        };
        return new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 4,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            Items = { _vaultPrimaryRow, _vaultSetupExtras },
        };
    }

    private void SetVaultSetupExpanded(bool open)
    {
        if (_vaultSetupExtras is not null)
            _vaultSetupExtras.Visible = open;
    }

    private void PopulateEsiHostDropDown()
    {
        _suppressEsiHost = true;
        try
        {
            _esiHost.Items.Clear();
            var active = EsiPlatformClient.ActiveProfileId ?? "";
            foreach (var id in EsiPlatformClient.KnownProfileIds)
            {
                var saved = EsiPlatformClient.ProfileExists(id);
                var label = saved ? id : $"{id} (run Dood)";
                _esiHost.Items.Add(new ListItem { Key = id, Text = label });
            }

            foreach (var id in EsiPlatformClient.ListSavedProfileIds())
            {
                if (Array.IndexOf(EsiPlatformClient.KnownProfileIds, id) >= 0) continue;
                _esiHost.Items.Add(new ListItem { Key = id, Text = id });
            }

            if (_esiHost.Items.Count == 0)
            {
                _esiHost.Items.Add(new ListItem
                {
                    Key = "",
                    Text = "Run Dood…",
                });
                _esiHost.SelectedKey = "";
            }
            else if (!string.IsNullOrWhiteSpace(active)
                     && _esiHost.Items.Any(i => string.Equals(i.Key, active, StringComparison.Ordinal)))
            {
                _esiHost.SelectedKey = active;
            }
            else
            {
                _esiHost.SelectedKey = _esiHost.Items[0].Key;
            }
        }
        finally
        {
            _suppressEsiHost = false;
        }
    }

    private void OnEsiHostChanged()
    {
        if (_suppressEsiHost) return;
        var key = _esiHost.SelectedKey ?? "";
        if (string.IsNullOrWhiteSpace(key)) return;
        if (!EsiPlatformClient.ProfileExists(key))
        {
            _status.Text = key == "esi-test"
                ? "Run Dood on esi-test, then pick esi-test here."
                : key == "tryesi"
                    ? "Run Dood on tryesi.com, then pick tryesi here."
                    : $"No saved profile '{key}'. Run Dood on that host.";
            PopulateEsiHostDropDown();
            return;
        }

        if (string.Equals(key, EsiPlatformClient.ActiveProfileId, StringComparison.OrdinalIgnoreCase))
            return;

        _status.Text = $"Switching Esi host to {key}…";
        var result = EsiHostSwitchService.Activate(key, quiet: false);
        PopulateEsiHostDropDown();
        if (result == Result.Success || result == Result.Nothing)
        {
            var core = EsiPlatformClient.ConfiguredCoreEndpoint;
            var host = "(no Core yet)";
            try
            {
                if (!string.IsNullOrWhiteSpace(core))
                    host = new Uri(core!).Host;
            }
            catch
            {
                host = core ?? host;
            }

            _status.Text = $"Esi host → {key} ({host}). Pick a vault or Connect (dc).";
            PopulateVaultAndSheets(
                DocumentSession.ForDocument(RhinoDoc.ActiveDoc?.RuntimeSerialNumber ?? 0));
        }
        else
        {
            _status.Text = $"Could not switch to {key}. See command line.";
        }
    }

    /// <summary>
    /// Eto often queues SelectedKeyChanged after Items.Clear / SelectedKey assign.
    /// Keep suppress until Idle so Populate cannot snap the vault back (vault change no-op bug).
    /// </summary>
    private void ReleaseVaultSuppressAfterIdle(int gen)
    {
        void OnIdle(object? sender, EventArgs e)
        {
            RhinoApp.Idle -= OnIdle;
            if (gen == _vaultPopulateGen)
                _suppressVault = false;
        }

        RhinoApp.Idle += OnIdle;
    }

    private void ReleaseSheetSuppressAfterIdle(int gen)
    {
        void OnIdle(object? sender, EventArgs e)
        {
            RhinoApp.Idle -= OnIdle;
            if (gen == _sheetPopulateGen)
                _suppressSheet = false;
        }

        RhinoApp.Idle += OnIdle;
    }

    private void PopulateVaultAndSheets(DocumentSession session)
    {
        PopulateEsiHostDropDown();

        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var docPath = doc?.Path;

        var vaultGen = ++_vaultPopulateGen;
        _suppressVault = true;
        try
        {
            _vault.Items.Clear();

            var currentVault = session.ProjectId;
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var usedTitles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            void AddVault(string id, string title)
            {
                if (string.IsNullOrWhiteSpace(id) || !seen.Add(id)) return;
                var shortId = BranchService.ShortVaultId(id);
                var name = string.IsNullOrWhiteSpace(title) ? null : title.Trim();
                if (string.Equals(name, "Untitled vault", StringComparison.OrdinalIgnoreCase)
                    || ConnectService.IsPlaceholderVaultTitle(name))
                    name = null;
                // Name only in the dropdown; full proj_* id stays on ListItem.Key (backend).
                // Append short id only when there is no title or two vaults share the same name.
                var label = string.IsNullOrWhiteSpace(name)
                    ? shortId
                    : usedTitles.Add(name)
                        ? name
                        : $"{name} ({shortId})";
                usedTitles.Add(name ?? shortId);
                _vault.Items.Add(new ListItem { Key = id, Text = label });
            }

            if (!string.IsNullOrEmpty(currentVault))
            {
                var title = ResolveVaultDisplayTitle(session, doc, docPath);
                AddVault(currentVault, title);
            }

            // Ooo created a vault; sheet not connected yet - still show the name (e.g. Microhome).
            if (string.IsNullOrEmpty(currentVault)
                && PendingVaultCheckout.TryGet(out var pendingId, out _, out var pendingLabel, out _))
            {
                AddVault(
                    pendingId,
                    string.IsNullOrWhiteSpace(pendingLabel) ? "Pending vault" : pendingLabel!);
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
                    Text = "Not connected",
                });
                _vault.SelectedKey = "";
            }
            else if (!string.IsNullOrEmpty(currentVault) && seen.Contains(currentVault))
            {
                // Only select the vault this sheet is actually bound to.
                _vault.SelectedKey = currentVault;
            }
            else if (string.IsNullOrEmpty(currentVault)
                && PendingVaultCheckout.TryGet(out var pendingSelectId, out _, out _, out _)
                && seen.Contains(pendingSelectId))
            {
                _vault.SelectedKey = pendingSelectId;
            }
            else
            {
                // Never fake-select another linked vault (looks switched when it is not).
                _vault.Items.Insert(0, new ListItem
                {
                    Key = "",
                    Text = "Pick a vault…",
                });
                _vault.SelectedKey = "";
            }
        }
        finally
        {
            ReleaseVaultSuppressAfterIdle(vaultGen);
        }

        var sheetGen = ++_sheetPopulateGen;
        _suppressSheet = true;
        try
        {
            _sheet.Items.Clear();

            var vaultId = session.ProjectId;
            var sheets = VaultAreaService.ListSheetsForVault(
                vaultId, docPath, session.ConnectedDocumentPath);

            if (string.IsNullOrWhiteSpace(docPath))
            {
                _sheet.Items.Add(new ListItem
                {
                    Key = SheetCurrentKey,
                    Text = "This sheet (unsaved / new)",
                });
                foreach (var s in sheets)
                {
                    _sheet.Items.Add(new ListItem
                    {
                        Key = s.Path,
                        Text = s.Label,
                    });
                }

                _sheet.SelectedKey = SheetCurrentKey;
            }
            else
            {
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
            ReleaseSheetSuppressAfterIdle(sheetGen);
        }
    }

    private static string ResolveVaultDisplayTitle(
        DocumentSession session, RhinoDoc? doc, string? docPath)
    {
        // Placeholder "Vault" from an unsaved Connect must not stick — learn folder / Esi name.
        if (!ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle))
            return session.VaultDisplayTitle!;

        if (doc is not null
            && ConnectService.TryLearnVaultTitleFromFolder(session, doc, syncEsi: true)
            && !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle))
            return session.VaultDisplayTitle!;

        if (VaultHome.TryLoadNearDocument(docPath, out var home)
            && !ConnectService.IsPlaceholderVaultTitle(home.Label)
            && (string.IsNullOrEmpty(session.ProjectId)
                || string.Equals(home.VaultId, session.ProjectId, StringComparison.Ordinal)))
            return home.Label!;

        var folderName = ConnectService.FolderNameForVault(docPath);
        if (!string.IsNullOrWhiteSpace(folderName))
            return folderName!;

        // Prefer Desk/web vault title from linked_vaults (do not fall back to .3dm stem first).
        if (!string.IsNullOrWhiteSpace(session.ProjectId))
        {
            foreach (var (id, title) in GetLinkedVaultChoices())
            {
                if (!string.Equals(id, session.ProjectId, StringComparison.Ordinal)) continue;
                if (!ConnectService.IsPlaceholderVaultTitle(title)) return title.Trim();
            }
        }
        if (doc is not null)
        {
            var fromDoc = ConnectService.VaultTitleFromDocument(doc);
            if (!ConnectService.IsPlaceholderVaultTitle(fromDoc))
                return fromDoc;
        }
        var stem = Path.GetFileNameWithoutExtension(docPath ?? "");
        return string.IsNullOrWhiteSpace(stem) ? "This vault" : stem;
    }

    internal static void ClearLinkedVaultCache()
    {
        lock (LinkedVaultCacheGate)
        {
            _linkedVaultCache = new List<(string Id, string Title)>();
            _linkedVaultCacheAt = DateTime.MinValue;
        }
    }

    private static List<(string Id, string Title)> GetLinkedVaultChoices()
    {
        List<(string Id, string Title)> cached;
        var stale = true;
        lock (LinkedVaultCacheGate)
        {
            cached = _linkedVaultCache;
            stale = _linkedVaultCacheAt == DateTime.MinValue
                || (DateTime.UtcNow - _linkedVaultCacheAt).TotalSeconds >= 45;
        }

        if (stale && Interlocked.CompareExchange(ref _linkedVaultFetchPending, 1, 0) == 0)
            _ = Task.Run(FetchLinkedVaultsInBackground);

        // Never GetAwaiter().GetResult() here: OpenPanel / RefreshHistory run on the Rhino UI thread.
        return cached;
    }

    private static void FetchLinkedVaultsInBackground()
    {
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
            }

            HistoryPanelHost.RefreshAll();
        }
        catch
        {
            lock (LinkedVaultCacheGate)
            {
                if (_linkedVaultCacheAt == DateTime.MinValue)
                    _linkedVaultCacheAt = DateTime.UtcNow;
            }
        }
        finally
        {
            Interlocked.Exchange(ref _linkedVaultFetchPending, 0);
        }
    }

    private void OnVaultRename()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        var session = DocumentSession.ForDocument(_docSerial);
        var rc = VaultAreaService.RenameVault(doc, session);
        if (rc == Result.Success)
        {
            ClearLinkedVaultCache();
            _status.Text = $"Vault renamed to \"{session.VaultDisplayTitle}\" (display only).";
            RefreshHistory();
        }
        else if (rc == Result.Failure)
        {
            _status.Text = "Could not rename vault.";
        }
    }

    private void OnVaultNew()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        var session = DocumentSession.ForDocument(_docSerial);
        var rc = VaultAreaService.CreateNewVault(doc, session);
        if (rc == Result.Success)
        {
            ClearLinkedVaultCache();
            session = DocumentSession.ForDocument(_docSerial);
            _status.Text =
                $"New vault {BranchService.ShortVaultId(session.ProjectId)} on this sheet. "
                + "Geometry unchanged. Save or Link folder for a local vault home.";
            RefreshHistory();
        }
        else if (rc == Result.Failure)
        {
            _status.Text = "Could not create vault.";
        }
    }

    private void OnVaultLink()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        var session = DocumentSession.ForDocument(_docSerial);
        var rc = VaultAreaService.LinkFolder(doc, session);
        if (rc == Result.Success)
        {
            _status.Text = "Vault home linked. Sheets bind on open/save (name = .3dm filename).";
            RefreshHistory();
        }
        else if (rc == Result.Failure)
        {
            _status.Text = "Could not link folder.";
        }
    }

    private void OnVaultChanged()
    {
        if (_suppressVault) return;
        if (_vault.SelectedKey is not { Length: > 0 } vaultId)
        {
            // "Pick a vault…" / empty - snap UI back to the bound vault.
            PopulateVaultAndSheets(DocumentSession.ForDocument(_docSerial));
            return;
        }

        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
            return;

        var fromId = session.ProjectId;
        var pickTitle = TitleFromVaultDropdown(vaultId);
        var nearPath = !string.IsNullOrWhiteSpace(doc.Path)
            ? doc.Path
            : session.ConnectedDocumentPath;

        var sheetChoice = VaultAreaService.PromptSheetForVaultPick(
            vaultId, nearPath, out var existingSheetPath);
        if (sheetChoice == VaultAreaService.VaultSheetChoice.Cancel)
        {
            _status.Text = "Vault sheet pick cancelled (or vault home linked). Still on main.";
            PopulateVaultAndSheets(session);
            return;
        }

        if (sheetChoice == VaultAreaService.VaultSheetChoice.ExistingSheet)
        {
            if (string.IsNullOrWhiteSpace(existingSheetPath)
                || !VaultAreaService.TryLaunchRhinoForSheet(existingSheetPath!))
            {
                _status.Text = "Could not open existing sheet in a new Rhino.";
                PopulateVaultAndSheets(session);
                return;
            }

            // Geometry hard lock: this canvas stays put; sheet opens on main in the new Rhino.
            _status.Text =
                $"Opened sheet {Path.GetFileName(existingSheetPath)} in a new Rhino for vault "
                + $"{BranchService.ShortVaultId(vaultId)} on main. This canvas unchanged.";
            PopulateVaultAndSheets(session);
            return;
        }

        _status.Text =
            $"Opening vault {(string.IsNullOrWhiteSpace(pickTitle) ? BranchService.ShortVaultId(vaultId) : pickTitle)} "
            + "on this sheet…";
        ClearLinkedVaultCache();
        var result = ConnectService.Connect(
            doc,
            projectIdOverride: vaultId,
            quiet: false,
            explicitVaultPick: true,
            bindAsNewSheet: true);
        session = DocumentSession.ForDocument(_docSerial);
        if (result != Result.Success)
        {
            _status.Text =
                $"Could not switch to {BranchService.ShortVaultId(vaultId)}. "
                + (string.IsNullOrEmpty(session.ProjectId)
                    ? "Connect (dc)."
                    : $"Still on {BranchService.ShortVaultId(session.ProjectId)}. See command line.");
            PopulateVaultAndSheets(session);
            return;
        }

        if (!string.IsNullOrWhiteSpace(pickTitle)
            && !ConnectService.IsPlaceholderVaultTitle(pickTitle))
            session.VaultDisplayTitle = pickTitle;

        var shown = ResolveVaultDisplayTitle(session, doc, doc?.Path);
        _status.Text =
            $"Vault \"{shown}\" ({BranchService.ShortVaultId(vaultId)}) on this sheet (new) · main"
            + (string.IsNullOrEmpty(fromId)
                ? ""
                : $" (was {BranchService.ShortVaultId(fromId)})")
            + ". Geometry unchanged. Save the .3dm to keep the binding.";
        RefreshHistory();
    }

    private string? TitleFromVaultDropdown(string vaultId)
    {
        foreach (var item in _vault.Items)
        {
            if (item is not ListItem li) continue;
            if (!string.Equals(li.Key, vaultId, StringComparison.Ordinal)) continue;
            var text = (li.Text ?? "").Trim();
            if (text.Length == 0) return null;
            var open = text.LastIndexOf(" (", StringComparison.Ordinal);
            if (open > 0 && text.EndsWith(")", StringComparison.Ordinal))
                return text.Substring(0, open).Trim();
            return text;
        }

        foreach (var (id, title) in GetLinkedVaultChoices())
        {
            if (string.Equals(id, vaultId, StringComparison.Ordinal)
                && !string.IsNullOrWhiteSpace(title))
                return title.Trim();
        }

        return null;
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

        if (!VaultAreaService.TryLaunchRhinoForSheet(key))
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
}
