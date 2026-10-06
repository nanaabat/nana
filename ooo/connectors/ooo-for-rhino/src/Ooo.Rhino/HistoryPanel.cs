using System;

using System.Collections.Generic;

using System.Linq;

using System.Threading.Tasks;

using Eto.Drawing;

using Eto.Forms;

using Ooo.Client;

using Rhino;

using Rhino.Commands;

using Rhino.UI;



namespace Ooo.Rhino;



/// <summary>MVP 1A history list with MVP 1B preview + land.</summary>

[System.Runtime.InteropServices.Guid("7F3A2B1C-9D8E-4F5A-B6C7-8E9D0A1B2C3D")]

public partial class HistoryPanel : Panel, IPanel

{

    private readonly uint _docSerial;

    private readonly GridView _grid = new() { ShowHeader = false, AllowMultipleSelection = false };
    /// <summary>Right pane: Moments for the open Seal / Working (or full Moments log).</summary>
    private readonly GridView _momentsGrid = new() { ShowHeader = false, AllowMultipleSelection = false };
    private Panel? _momentsPane;
    private bool _momentsCollapsed;

    private readonly Button _refresh = new() { Text = "Refresh" };

    private readonly Button _retrySync = new()
    {
        Text = "Retry sync",
        ToolTip = DoodCopy.TipRetry,
    };

    private readonly Button _clearQueue = new()
    {
        Text = "Clear queue",
        ToolTip = DoodCopy.TipClearQueue,
    };

    private readonly Button _land = new() { Text = "Land", ToolTip = DoodCopy.TipLand };

    private readonly Button _landHead = new() { Text = "Latest", Visible = false, ToolTip = DoodCopy.TipLatest };

    private readonly Button _landSaved = new() { Text = "Saved", Visible = false };

    private readonly Button _fork = new() { Text = "Fork", ToolTip = DoodCopy.TipFork };
    private readonly Button _knife = new()
    {
        Text = "Knife",
        ToolTip = DoodCopy.TipKnife,
    };

    private readonly Button _zip = new()
    {
        Text = "Zip",
        ToolTip = DoodCopy.TipZip,
        Visible = false,
    };

    private readonly Label _hint;

        private readonly Label _status = new() { Text = "Connect" };
    private readonly Label _poweredBy = new()
    {
        Text = "powered by ooo",
        TextColor = EsiPanelTheme.Muted,
        ToolTip = "OOO runs under Doud. Type Connect (dc), Seal (ds), or open the Doud panel.",
    };

    private readonly DropDown _branch = new() { ToolTip = "Active branch — switch futures or rename with the button beside it." };

    private readonly Button _renameBranch = new() { Text = "Rename", ToolTip = "Give this branch a creative name (or OooRenameBranch in the command line)." };
    private readonly Button _mergeBranch = new()
    {
        Text = "Merge ↑",
        ToolTip = "Echo: fold this explore/knife branch into its parent (same as Zip). OooMergeBranch.",
    };
    private readonly Button _peekTip = new()
    {
        Text = "Peek tip",
        ToolTip = "Echo: preview another branch tip without changing your write branch.",
    };
    private readonly Button _promoteMain = new()
    {
        Text = "Promote to main",
        ToolTip = "Echo/Mist: fold this branch onto main (owner/maintainer). Same marriage as Zip onto main.",
    };
    private readonly Button _presence = new()
    {
        Text = "Who's here",
        ToolTip = "Mist presence heartbeat + teammate tip observe (Phase 2).",
    };
    private readonly Button _liveStart = new()
    {
        Text = "Open canvas",
        ToolTip = "Open shared Mist canvas as editor (max 2). Ambient join also runs after Connect (dc).",
    };
    private readonly Button _liveJoin = new()
    {
        Text = "Follow / Edit",
        ToolTip = "Join open canvas on this vault. Prefers editing; falls back to following.",
    };
    private readonly Button _livePoll = new()
    {
        Text = "Sync tip",
        ToolTip = "Fetch canvas tip ops (fallback if WebSocket is down).",
    };
    private readonly Button _liveLeave = new()
    {
        Text = "Leave canvas",
        ToolTip = "Leave canvas (session stays open for teammates).",
    };
    private readonly Button _liveEnd = new()
    {
        Text = "Close canvas",
        ToolTip = "Owner/maintainer: close canvas for everyone.",
    };
    private readonly Button _livePublish = new()
    {
        Text = "Share tip",
        ToolTip = "Editor: push current poses as MistOps (hashes only).",
    };
    private readonly Button _liveClaim = new()
    {
        Text = "Take edit",
        ToolTip = "Follower: take an editor seat when one frees (max 2).",
    };
    private readonly Button _liveCheckpoint = new()
    {
        Text = "Checkpoint",
        ToolTip = "Editor: durable checkpoint. Follower: snapshot-fork tip to your branch.",
    };
    private readonly Button _linkPart = new()
    {
        Text = "Link part",
        ToolTip = "Compose a linked Mist document into the shell (ADR-015). Keeps the shell light.",
    };
    private readonly Button _editPart = new()
    {
        Text = "Edit part",
        ToolTip = "Set which document (shell or linked part) canvas edits namespace into.",
    };
    private readonly Button _newExplore = new()
    {
        Text = "New explore",
        ToolTip = "Echo or ORWD: branch from main Now. ORWD visual next also opens explore. Zip/Merge ↑ marries back when Echo is on (OooNewExplore).",
    };
    private readonly Button _returnToMain = new()
    {
        Text = "Return to main",
        ToolTip = "Show main latest only. Does NOT merge. Use Zip or Merge ↑ on the explore/knife sheet first (OooReturnToMain).",
    };
    private readonly Button _refreshSuggest = new() { Text = "Visual next", ToolTip = "ORWD: propose next geometry from brief + Echo history. Click = visual aid; Accept = put on canvas." };
    private readonly TextBox _briefBox = new()
    {
        PlaceholderText = "Brief: e.g. house massing, pitched roof…",
        Width = 280,
        ToolTip = "Tell ORWD what you are building (text context). Solo ORWD still also reads Echo geometry history on this vault.",
    };
    private readonly Button _saveBrief = new()
    {
        Text = "Save brief",
        ToolTip = "Save design brief to Esi so Visual next uses your intent.",
    };
    private readonly Button _acceptSuggest = new()
    {
        Text = "Accept",
        ToolTip = "Keep the previewed ORWD proposal on an explore canvas. Then Seal to name the moment.",
        Enabled = false,
    };
    private readonly Button _rejectSuggest = new()
    {
        Text = "Reject",
        ToolTip = "Discard the ORWD visual aid and restore the canvas to the pre-preview moment.",
        Enabled = false,
    };
    private SuggestRow? _pendingOrwdProposal;
    private string? _orwdPreviewRestoreRecordId;
    private string? _orwdPendingScope;
    private int _orwdPreviewApplied;
    private int _orwdPreviewSkipped;
    private readonly Button _tabSeals = new()
    {
        Text = "Seals",
        ToolTip = DoodCopy.TipSeals,
    };
    private readonly Button _tabMoments = new()
    {
        Text = "Moments",
        ToolTip = DoodCopy.TipMoments,
    };
    private readonly Button _backSeals = new()
    {
        Text = "← Seals",
        ToolTip = DoodCopy.TipBack,
        Visible = false,
    };
    private readonly Button _collapseMomentsBtn = new()
    {
        Text = "⟨",
        ToolTip = "Collapse Moments pane",
        Width = 28,
    };
    private readonly Button _expandMomentsBtn = new()
    {
        Text = "Moments ⟩",
        ToolTip = "Show Moments pane",
        Visible = false,
    };
    private readonly Button _tabThisSeal = new()
    {
        Text = "This Seal",
        ToolTip = DoodCopy.TipThisSeal,
        Visible = false,
    };
    private readonly Button _openSpan = new()
    {
        Text = "Open",
        ToolTip = DoodCopy.TipOpen,
        Visible = false,
    };
    private readonly Button _seal = new()
    {
        Text = "Seal",
        ToolTip = DoodCopy.TipSeal,
    };
    private readonly Button _connect = new()
    {
        Text = DoodCopy.Connect,
        ToolTip = DoodCopy.TipConnect,
    };
    private readonly TextBox _sealName = new()
    {
        PlaceholderText = "Name",
        ToolTip = DoodCopy.TipName,
    };
    private readonly Button _autoSeal = new()
    {
        Text = "AutoSeal",
        ToolTip = DoodCopy.TipAutoSeal,
    };
    private readonly Button _compare = new()
    {
        Text = "Compare",
        ToolTip = DoodCopy.TipCompare,
        Visible = false,
    };
    private readonly Button _compareWorking = new()
    {
        Text = "Back to Working",
        ToolTip = "Show the Working tip in this viewport (Compare stays on).",
        Visible = false,
    };
    private readonly Button _compareLookParent = new()
    {
        Text = "Look parent tip",
        ToolTip = "Knifed child only: Land Looking at the parent tip from the soft link.",
        Visible = false,
    };
    private readonly DropDown _lookSeal = new()
    {
        ToolTip = "Go to a Seal tip (exact geometry, same as History row). With Compare on, this is Looking.",
        Visible = false,
        Width = 160,
    };
    private readonly Label _lookSealLabel = new()
    {
        Text = "Seal:",
        Visible = false,
    };
    private readonly Label _compareRoles = new()
    {
        Text = "",
        Visible = false,
        Font = SystemFonts.Bold(),
    };
    private readonly Label _knifeLink = new()
    {
        Text = "",
        Visible = false,
        TextColor = Colors.Gray,
    };
    private readonly Button _tracePad = new()
    {
        Text = "Trace pad",
        ToolTip = "Open or refresh the Trace pad (starter underlay + Working page). OooTrace.",
    };
    private readonly Button _tracePush = new()
    {
        Text = "Push page",
        ToolTip = "New trace page on top; pages below go dim. OooTracePush.",
    };
    private readonly Button _traceFlipOlder = new()
    {
        Text = "Flip older",
        ToolTip = "Focus the page below (older, dimmer side). OooTraceFlip.",
    };
    private readonly Button _traceFlipNewer = new()
    {
        Text = "Flip newer",
        ToolTip = "Focus the page above (newer). OooTraceFlip.",
    };
    private readonly Button _traceCarry = new()
    {
        Text = "Carry forward",
        ToolTip = "Bake the dim page below focus into Working (pool refs, no mesh copies). OooTraceCarry.",
    };
    private readonly Label _traceStatus = new()
    {
        Text = "",
        TextColor = Colors.Gray,
        Visible = false,
    };
    private readonly StackLayout _traceRow;
    private readonly DropDown _hostModel = new()
    {
        Visible = false,
        ToolTip = "Active model inside Doud (Echo, ORWD, Mist, Inum).",
    };
    private readonly Button _modelChip = new()
    {
        Text = "Echo",
        ToolTip = DoodCopy.TipModel,
    };
    private readonly SoftChipButton _updateBubble = new()
    {
        Text = "",
        Visible = false,
        Height = 32,
        ToolTip = DoodCopy.TipUpdateBubble,
    };
    private readonly Slider _scrub = new()
    {
        MinValue = 0,
        MaxValue = 1,
        Enabled = false,
        Visible = false,
        ToolTip = DoodCopy.TipScrub,
    };
    private StackLayout? _forwardRow;
    private readonly GridView _suggestGrid = new() { ShowHeader = true, AllowMultipleSelection = false, Visible = false, Height = 110 };
    private readonly Label _suggestHint = new()
    {
        Text = "ORWD visual next (click to rebuild on explore canvas).",
        TextColor = Colors.Gray,
        Visible = false,
    };

    // Default surface: Seals | Moments, vault/sheet, list, Name + Seal.
    // Setup / Tools / Explore / Echo live under Options.
    private readonly Button _toggleOptions = new()
    {
        Text = "Options",
        ToolTip = DoodCopy.TipOptions,
    };
    private readonly Button _toggleSetup = new()
    {
        Text = "Setup",
        ToolTip = DoodCopy.TipSetup,
    };
    private readonly Button _toggleMore = new()
    {
        Text = "Tools",
        ToolTip = DoodCopy.TipTools,
    };
    private readonly Button _toggleBranch = new()
    {
        Text = "Branch",
        ToolTip = "Branch switch, Merge, Peek, Promote.",
        Visible = false,
    };
    private readonly Button _toggleLive = new()
    {
        Text = "Live",
        ToolTip = "Mist presence and share.",
        Visible = false,
    };
    private readonly Button _toggleExplore = new()
    {
        Text = "Explore",
        ToolTip = "Explore branch and ORWD next.",
        Visible = false,
    };
    private StackLayout? _setupPanel;
    private StackLayout? _morePanel;
    private StackLayout? _branchPanel;
    private StackLayout? _mistPanel;
    private StackLayout? _explorePanel;
    private StackLayout? _disclosureRow;
    private StackLayout? _optionsSectionRow;
    private bool _optionsOpen;
    private bool _setupOpen;
    private bool _moreOpen;
    private bool _branchOpen;
    private bool _liveOpen;
    private bool _exploreOpen;
    private bool _branchSectionAvailable;

    private bool _suppressPreview;
    private bool _suppressBranch;
    private bool _suppressScrub;
    private bool _suppressHostModel;
    private bool _suppressLookSeal;
    private bool _analyticsPanelOpened;
    private DateTime _lastHostModelAccountSync = DateTime.MinValue;
    /// <summary>Last Seal/Moment record id hover-previewed (skip repeat MouseMove work).</summary>
    private string? _hoverPreviewRecordId;
    /// <summary>Amber peek (hover / scrub). Distinct from blue Here (click / Land).</summary>
    private string? _peekRecordId;
    /// <summary>Blue stay highlight after click travel (or Land here).</summary>
    private string? _hereRecordId;
    /// <summary>Scrub drag coalesces onto Idle so selection does not follow every tick.</summary>
    private bool _scrubDragging;
    private bool _scrubIdleHooked;
    private string? _pendingScrubRecordId;
    private readonly Label _scrubState = new()
    {
        Text = "",
        Visible = false,
    };
    /// <summary>Local records projected into the open panel before the deferred Core reload.</summary>
    private readonly HashSet<string> _optimisticMomentIds = new(StringComparer.Ordinal);
    /// <summary>Seals tab (default) vs Moments tab (full capture log).</summary>
    private enum HistoryTabKind { Seals, Moments }

    private HistoryTabKind _historyTab = HistoryTabKind.Seals;

    /// <summary>
    /// When set on Seals tab: tip record id for open Seal span, or <see cref="WorkingFocusKey"/>
    /// for unsealed working moments.
    /// </summary>
    private string? _sealFocusTipId;

    private const string WorkingFocusKey = "__working__";

    /// <summary>After Seal, highlight this tip on the Seals list.</summary>
    private string? _pendingSelectSealId;



    public static Guid PanelId => new("7F3A2B1C-9D8E-4F5A-B6C7-8E9D0A1B2C3D");

    internal bool MatchesDoc(uint docSerial) => _docSerial == docSerial;

    /// <summary>Command-line Fork entry (same as the Fork button).</summary>
    internal void RunForkFromCommand() => ForkSelected();

    public HistoryPanel(uint docSerial)

    {

        _docSerial = docSerial;

        // Land is travel-only: UpdateComposerChrome shows it when looking at the past.
        _land.Visible = false;
        _landSaved.Visible = false;
        _knife.Visible = OooRhinoFeature.EchoBranchEnabled;
        _zip.Visible = false; // knifed child only (ApplyHostModelUi / UpdateKnifeChrome)
        _newExplore.Visible = OooRhinoFeature.EchoBranchEnabled;
        _returnToMain.Visible = OooRhinoFeature.EchoBranchEnabled;
        _refreshSuggest.Visible = OooRhinoFeature.ForwardEnabled;
        _suggestGrid.Visible = OooRhinoFeature.ForwardEnabled;
        _suggestHint.Visible = OooRhinoFeature.ForwardEnabled;
        _acceptSuggest.Visible = OooRhinoFeature.ForwardEnabled;
        _rejectSuggest.Visible = OooRhinoFeature.ForwardEnabled;
        _briefBox.Visible = OooRhinoFeature.ForwardEnabled;
        _saveBrief.Visible = OooRhinoFeature.ForwardEnabled;

        _hint = new Label
        {
            // Kept for ToolTip/source text; not shown in the calm default stack.
            Text = OooRhinoFeature.LandEnabled
                ? "Vault = many sheets. Seals | Moments · hover ~0s when warm · click to travel · Ctrl+Alt+S to Seal."
                : "Vault = many sheets. This sheet's story as you work.",
            TextColor = EsiPanelTheme.Muted,
            Visible = false,
        };



        _grid.Columns.Add(new GridColumn
        {
            HeaderText = "",
            DataCell = new TextBoxCell { Binding = Binding.Property<HistoryRow, string>(r => r.ChronicleLine) },
            Width = 220,
        });
        _momentsGrid.Columns.Add(new GridColumn
        {
            HeaderText = "",
            DataCell = new TextBoxCell { Binding = Binding.Property<HistoryRow, string>(r => r.ChronicleLine) },
            Width = 220,
        });



        _refresh.Click += (_, _) => RefreshHistory();

        _retrySync.Click += (_, _) => OnRetrySync();
        _clearQueue.Click += (_, _) => OnClearQueue();

        _land.Click += (_, _) => LandSelected(force: true);

        _landHead.Click += (_, _) => LandAtHead();
        _landSaved.Click += (_, _) => LandAtSavedSync();
        _fork.Click += (_, _) => ForkSelected();
        _knife.Click += (_, _) => OnKnife();
        _zip.Click += (_, _) => OnMergeBranch();
        _seal.Click += (_, _) => OnSeal();
        _connect.Click += (_, _) => OnConnect();
        // Same path as the Seal button: type a name, press Enter.
        _sealName.KeyDown += (_, e) =>
        {
            if (e.Key == Keys.Enter)
            {
                e.Handled = true;
                OnSeal();
                return;
            }
            if (e.Key == Keys.Escape)
            {
                e.Handled = true;
                _sealName.Text = "";
            }
        };
        _autoSeal.Click += (_, _) => OnAutoSeal();
        _tabSeals.Click += (_, _) => SetHistoryTab(HistoryTabKind.Seals);
        _tabMoments.Click += (_, _) => OnMomentsLayer();
        _tabThisSeal.Click += (_, _) =>
        {
            if (string.IsNullOrEmpty(_sealFocusTipId)
                && _grid.SelectedItem is HistoryRow selected)
            {
                OpenSelectedSealMoments();
                return;
            }
            UpdateHistoryTabChrome();
        };
        _openSpan.Click += (_, _) => OpenSelectedSealMoments();
        _backSeals.Click += (_, _) => CloseSealOpen();
        _compare.Click += (_, _) => OnCompareToggle();
        _compareWorking.Click += (_, _) => OnCompareBackToWorking();
        _compareLookParent.Click += (_, _) => OnCompareLookParentTip();
        _lookSeal.SelectedKeyChanged += (_, _) => OnLookSealChanged();

        // Hover = soft peek. Click = black Here (travel). Scrub = peek only (no selection thrash).
        WireChronicleGrid(_grid, sealsSide: true);
        WireChronicleGrid(_momentsGrid, sealsSide: false);
        _collapseMomentsBtn.Click += (_, _) => SetMomentsCollapsed(true);
        _expandMomentsBtn.Click += (_, _) => SetMomentsCollapsed(false);
        BuildSealContextMenu();

        _branch.SelectedKeyChanged += (_, _) => OnBranchChanged();
        _renameBranch.Click += (_, _) => OnRenameBranch();
        _mergeBranch.Click += (_, _) => OnMergeBranch();
        _peekTip.Click += (_, _) => OnPeekBranchTip();
        _promoteMain.Click += (_, _) => OnPromoteToMain();
        _presence.Click += (_, _) => OnMistPresence();
        _liveStart.Click += (_, _) => OnMistLiveStart();
        _liveJoin.Click += (_, _) => OnMistLiveJoin();
        _livePoll.Click += (_, _) => OnMistLivePoll();
        _liveLeave.Click += (_, _) => OnMistLiveLeave();
        _liveEnd.Click += (_, _) => OnMistLiveEnd();
        _livePublish.Click += (_, _) => OnMistLivePublish();
        _liveClaim.Click += (_, _) => OnMistLiveClaim();
        _liveCheckpoint.Click += (_, _) => OnMistCheckpoint();
        _linkPart.Click += (_, _) => OnMistLinkPart();
        _editPart.Click += (_, _) => OnMistEditPart();
        _newExplore.Click += (_, _) => OnNewExplore();
        _returnToMain.Click += (_, _) => OnReturnToMain();
        _refreshSuggest.Click += (_, _) => RefreshOrwdSuggestions();
        _saveBrief.Click += (_, _) => OnSaveOrwdBrief();
        _acceptSuggest.Click += (_, _) => OnAcceptOrwdProposal();
        _rejectSuggest.Click += (_, _) => OnRejectOrwdProposal();
        _hostModel.SelectedKeyChanged += OnHostModelSelectedKeyChanged;
        _modelChip.Click += (_, _) => ShowHostModelMenu();
        _updateBubble.Click += (_, _) =>
        {
            try { RhinoApp.RunScript("_DoodUpdate", false); }
            catch { /* ignore */ }
        };
        _scrub.ValueChanged += (_, _) => OnScrubChanged();
        _scrub.MouseDown += (_, _) => { _scrubDragging = true; };
        _scrub.MouseUp += (_, _) => OnScrubDragEnded();
        _tracePad.Click += (_, _) => OnTracePad();
        _tracePush.Click += (_, _) => OnTracePush();
        _traceFlipOlder.Click += (_, _) => OnTraceFlip(-1);
        _traceFlipNewer.Click += (_, _) => OnTraceFlip(1);
        _traceCarry.Click += (_, _) => OnTraceCarry();

        _suggestGrid.Columns.Add(new GridColumn
        {
            HeaderText = "Visual",
            DataCell = new TextBoxCell { Binding = Binding.Property<SuggestRow, string>(r => r.Visual) },
            Width = 56,
        });
        _suggestGrid.Columns.Add(new GridColumn
        {
            HeaderText = "Next move",
            DataCell = new TextBoxCell { Binding = Binding.Property<SuggestRow, string>(r => r.Label) },
            Width = 220,
        });
        _suggestGrid.Columns.Add(new GridColumn
        {
            HeaderText = "CAD",
            DataCell = new TextBoxCell { Binding = Binding.Property<SuggestRow, string>(r => r.Cad) },
            Width = 120,
        });
        _suggestGrid.Columns.Add(new GridColumn
        {
            HeaderText = "Hint",
            DataCell = new TextBoxCell { Binding = Binding.Property<SuggestRow, string>(r => r.Hint) },
            Width = 180,
        });
        _suggestGrid.SelectionChanged += (_, _) => OnSuggestSelected();

        var vaultSheetRow = BuildVaultSheetRow();

        _branchPanel = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items = { _branch, _renameBranch, _mergeBranch, _peekTip, _promoteMain },
        };

        _mistPanel = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items =
            {
                _presence, _liveStart, _liveJoin, _liveClaim, _livePublish, _livePoll,
                _liveCheckpoint, _linkPart, _editPart, _liveLeave, _liveEnd,
            },
        };

        _forwardRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items = { _newExplore, _returnToMain, _refreshSuggest, _acceptSuggest, _rejectSuggest },
        };

        var briefRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = OooRhinoFeature.ForwardEnabled,
            Items = { _briefBox, _saveBrief },
        };

        _traceRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items = { _tracePad, _tracePush, _traceFlipOlder, _traceFlipNewer, _traceCarry },
        };

        // Action row: one filled verb + optional name. Land only when looking at the past.
        var composerBar = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items = { _connect, new StackLayoutItem(_sealName, true), _seal },
        };
        if (OooRhinoFeature.LandEnabled)
            composerBar.Items.Add(_land);

        var statusRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items =
            {
                new StackLayoutItem(_status, true),
                _toggleOptions,
            },
        };

        _morePanel = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items =
            {
                _autoSeal,
                _compare, _compareWorking, _lookSealLabel, _lookSeal, _compareLookParent,
                _refresh, _retrySync, _clearQueue,
                _fork,
            },
        };
        if (OooRhinoFeature.LandEnabled)
        {
            _landHead.Visible = true;
            _morePanel.Items.Add(_landHead);
        }

        _setupPanel = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 4,
            Visible = false,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
        };

        var exploreKnifeRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items = { _knife, _zip },
        };

        _explorePanel = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 4,
            Visible = false,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            Items =
            {
                exploreKnifeRow,
                _forwardRow,
                briefRow,
                _suggestHint,
                _suggestGrid,
                _traceRow,
                _traceStatus,
            },
        };

        _optionsSectionRow = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Visible = false,
            Items = { _toggleSetup, _toggleMore, _toggleBranch, _toggleLive, _toggleExplore },
        };
        // Options lives on the status row.
        _disclosureRow = null;

        _toggleOptions.Click += (_, _) =>
        {
            _optionsOpen = !_optionsOpen;
            ApplyCalmDisclosure();
        };
        _toggleSetup.Click += (_, _) =>
        {
            _setupOpen = !_setupOpen;
            ApplyCalmDisclosure();
        };
        _toggleMore.Click += (_, _) =>
        {
            _moreOpen = !_moreOpen;
            ApplyCalmDisclosure();
        };
        _toggleBranch.Click += (_, _) =>
        {
            _branchOpen = !_branchOpen;
            ApplyCalmDisclosure();
        };
        _toggleLive.Click += (_, _) =>
        {
            _liveOpen = !_liveOpen;
            ApplyCalmDisclosure();
        };
        _toggleExplore.Click += (_, _) =>
        {
            _exploreOpen = !_exploreOpen;
            ApplyCalmDisclosure();
        };

        // Pane headers: Seals | Moments (Moments collapses like a Cursor side panel).
        var sealsHeader = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items = { _tabSeals, _backSeals, new StackLayoutItem(_expandMomentsBtn, true) },
        };
        var momentsHeader = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 6,
            VerticalContentAlignment = VerticalAlignment.Center,
            Items =
            {
                new StackLayoutItem(_tabMoments, true),
                _collapseMomentsBtn,
            },
        };

        var sealsPane = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 4,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            BackgroundColor = Colors.Transparent,
            Items =
            {
                sealsHeader,
                new StackLayoutItem(_grid, VerticalAlignment.Stretch) { Expand = true },
            },
        };

        _momentsPane = new Panel
        {
            BackgroundColor = Colors.Transparent,
            Content = new StackLayout
            {
                Orientation = Orientation.Vertical,
                Spacing = 4,
                HorizontalContentAlignment = HorizontalAlignment.Stretch,
                BackgroundColor = Colors.Transparent,
                Items =
                {
                    momentsHeader,
                    new StackLayoutItem(_momentsGrid, VerticalAlignment.Stretch) { Expand = true },
                },
            },
        };

        // Seals left · Moments right (collapsible). Soft fillet chrome — not pill soup.
        var chronicleSplit = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            VerticalContentAlignment = VerticalAlignment.Stretch,
            BackgroundColor = Colors.Transparent,
            Items =
            {
                new StackLayoutItem(sealsPane, VerticalAlignment.Stretch) { Expand = true },
                new StackLayoutItem(_momentsPane, VerticalAlignment.Stretch) { Expand = true },
            },
        };

        // Calm stack: action → status → Seals|Moments → vault.
        // Chronicle split must Expand+Stretch so grids get bounded height.
        var body = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 8,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            BackgroundColor = Colors.Transparent,
            Items =
            {
                composerBar,
                _updateBubble,
                statusRow,
                _knifeLink,
                _compareRoles,
                _optionsSectionRow,
                _setupPanel,
                _morePanel,
                _branchPanel,
                _mistPanel,
                _explorePanel,
                new StackLayoutItem(chronicleSplit, VerticalAlignment.Stretch) { Expand = true },
                vaultSheetRow,
                _scrubState,
                _scrub,
                _poweredBy,
            },
        };

        var card = new EsiSoftCard
        {
            Radius = EsiPanelTheme.CardRadius,
            CardFill = EsiPanelTheme.Surface,
            CardBorder = EsiPanelTheme.Border,
            Content = body,
        };

        Content = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Padding = EsiPanelTheme.PanelMargin,
            Spacing = 0,
            HorizontalContentAlignment = HorizontalAlignment.Stretch,
            VerticalContentAlignment = VerticalAlignment.Stretch,
            BackgroundColor = EsiPanelTheme.Bg,
            Items =
            {
                new StackLayoutItem(card, VerticalAlignment.Stretch) { Expand = true },
            },
        };

        UpdateAutoSealChrome();
        ApplyCalmDisclosure();
        EsiPanelTheme.ApplyTo(Content);
        ApplyPowerChrome();
        SoftNative.Apply(card, EsiPanelTheme.CardRadius);
        SoftNative.Apply(_sealName, EsiPanelTheme.ChipRadius, outlined: true);
        SoftNative.Apply(_vault, EsiPanelTheme.ChipRadius, outlined: true);
        SoftNative.Apply(_sheet, EsiPanelTheme.ChipRadius, outlined: true);
        EsiPanelTheme.StylePrimary(_seal);
        EsiPanelTheme.StylePrimary(_land);
        EsiPanelTheme.StyleChip(_modelChip, false);
        EsiPanelTheme.StyleTab(_tabSeals, true);
        EsiPanelTheme.StyleTab(_tabMoments, false);
        EsiPanelTheme.StyleTab(_toggleOptions, false);
        EsiPanelTheme.StyleTab(_collapseMomentsBtn, false);
        EsiPanelTheme.StyleTab(_expandMomentsBtn, false);
        UpdateHistoryTabChrome();
        ApplyMomentsPaneChrome();
        _vaultSheetDot.TextColor = EsiPanelTheme.Muted;
        _scrubState.TextColor = EsiPanelTheme.Muted;
        _poweredBy.TextColor = EsiPanelTheme.Muted;
        try
        {
            _poweredBy.Font = new Font(SystemFonts.Default().Family, 8f);
        }
        catch
        {
            // ignore
        }
        SyncModelChip();

        HistoryPanelHost.Register(this);

        // OpenPanel constructs this on the command thread. Paint local chrome first;
        // Esi session / vault list load on Idle + background (GetLinkedVaultChoices).
        _status.Text = DoodCopy.NotConnectedHint;
        _status.ToolTip = "Connect · Ctrl+Alt+C";
        _status.TextColor = EsiPanelTheme.Muted;
        ApplyUpdateBubble(DoodUpdateService.BubbleMessage);
        RhinoApp.Idle += OnFirstHistoryPaint;

    }

    private void WireChronicleGrid(GridView grid, bool sealsSide)
    {
        grid.MouseMove += OnGridMouseMove;
        grid.MouseLeave += OnGridMouseLeave;
        grid.CellClick += OnGridCellClick;
        grid.CellFormatting += OnGridCellFormatting;
        grid.CellDoubleClick += (_, _) =>
        {
            if (grid.SelectedItem is not HistoryRow dbl) return;
            if (sealsSide
                && (dbl.Kind == HistoryRowKind.Seal || dbl.Kind == HistoryRowKind.Working))
            {
                OpenSealOrWorking(DocumentSession.ForDocument(_docSerial), dbl);
                return;
            }
            LandSelected(force: true);
        };
        grid.MouseUp += OnGridMouseUp;
        grid.KeyDown += OnGridKeyDown;
    }

    private void SetMomentsCollapsed(bool collapsed)
    {
        _momentsCollapsed = collapsed;
        ApplyMomentsPaneChrome();
        if (!collapsed
            && string.IsNullOrEmpty(_sealFocusTipId)
            && _historyTab != HistoryTabKind.Moments)
        {
            // Expanding with nothing open → show Working / Moments layer.
            OnMomentsLayer();
            return;
        }
        UpdateHistoryTabChrome();
    }

    private void ApplyMomentsPaneChrome()
    {
        if (_momentsPane is not null)
            _momentsPane.Visible = !_momentsCollapsed;
        _collapseMomentsBtn.Visible = !_momentsCollapsed;
        _expandMomentsBtn.Visible = _momentsCollapsed;
        EsiPanelTheme.StyleTab(_collapseMomentsBtn, false);
        EsiPanelTheme.StyleTab(_expandMomentsBtn, false);
    }

    private bool MomentsContentActive =>
        !_momentsCollapsed
        && (_historyTab == HistoryTabKind.Moments || !string.IsNullOrEmpty(_sealFocusTipId));

    private GridView ActiveChronicleGrid() =>
        MomentsContentActive ? _momentsGrid : _grid;

    private HistoryRow? SelectedHistoryRow()
    {
        if (MomentsContentActive && _momentsGrid.SelectedItem is HistoryRow m)
            return m;
        return _grid.SelectedItem as HistoryRow;
    }

    internal void ApplyUpdateBubble(string? message)
    {
        var text = (message ?? "").Trim();
        if (string.IsNullOrEmpty(text))
        {
            _updateBubble.Visible = false;
            _updateBubble.Text = "";
            return;
        }

        _updateBubble.Text = text;
        _updateBubble.Visible = true;
        _updateBubble.On = true;
        _updateBubble.Invalidate();
    }

    private void OnFirstHistoryPaint(object? sender, EventArgs e)
    {
        RhinoApp.Idle -= OnFirstHistoryPaint;
        RefreshHistory();
        DoodUpdateService.CheckInBackground(announceBubble: true);
    }

    /// <summary>
    /// Default surface stays Seals / Moments. Options reveals Setup, Tools, and the rest.
    /// </summary>
    private void ApplyCalmDisclosure()
    {
        var mist = OooRhinoFeature.MistEnabled;
        // Knife / Explore / ORWD-next chrome locked off (ExploreEnabled). Seals + Moments only.
        var explore = OooRhinoFeature.ExploreEnabled;

        _toggleOptions.Text = "Options";
        EsiPanelTheme.StyleTab(_toggleOptions, _optionsOpen);
        if (_optionsSectionRow is not null)
            _optionsSectionRow.Visible = _optionsOpen;

        _toggleSetup.Text = "Setup";
        _toggleMore.Text = "Tools";
        _toggleBranch.Text = "Branch";
        _toggleLive.Text = "Live";
        _toggleExplore.Text = "Explore";
        EsiPanelTheme.StyleTab(_toggleSetup, _setupOpen);
        EsiPanelTheme.StyleTab(_toggleMore, _moreOpen);
        EsiPanelTheme.StyleTab(_toggleBranch, _branchOpen);
        EsiPanelTheme.StyleTab(_toggleLive, _liveOpen);
        EsiPanelTheme.StyleTab(_toggleExplore, _exploreOpen);

        _toggleSetup.Visible = _optionsOpen;
        _toggleMore.Visible = _optionsOpen;
        _toggleBranch.Visible = _optionsOpen && _branchSectionAvailable && OooRhinoFeature.EchoBranchEnabled;
        _toggleLive.Visible = _optionsOpen && mist;
        _toggleExplore.Visible = _optionsOpen && explore;

        var showSetup = _optionsOpen && _setupOpen;
        var showTools = _optionsOpen && _moreOpen;
        var showBranch = _optionsOpen && _branchOpen && _branchSectionAvailable && OooRhinoFeature.EchoBranchEnabled;
        var showLive = _optionsOpen && _liveOpen && mist;
        var showExplore = _optionsOpen && _exploreOpen && explore;

        SetVaultSetupExpanded(showSetup);
        if (_setupPanel is not null)
            _setupPanel.Visible = false;
        if (_morePanel is not null)
            _morePanel.Visible = showTools;
        if (_branchPanel is not null)
            _branchPanel.Visible = showBranch;
        if (_mistPanel is not null)
            _mistPanel.Visible = showLive;
        if (_explorePanel is not null)
            _explorePanel.Visible = showExplore;

        if (_forwardRow is not null)
        {
            _forwardRow.Visible =
                showExplore
                && (OooRhinoFeature.EchoBranchEnabled || OooRhinoFeature.ForwardEnabled);
        }

        UpdateComposerChrome();
    }

    /// <summary>
    /// Land stays available for travel, but the default bar only shows it when looking at the past.
    /// Latest / Land head stay under Options · Tools.
    /// </summary>
    private void UpdateComposerChrome()
    {
        if (!OooRhinoFeature.LandEnabled)
        {
            _land.Visible = false;
            ApplyPowerChrome();
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        var viewing = session.ViewingRecordId ?? session.LandedRecordId;
        var lookingAtPast = !string.IsNullOrEmpty(viewing)
            && !string.IsNullOrEmpty(session.TimelineHead)
            && !string.Equals(viewing, session.TimelineHead, StringComparison.Ordinal);
        // Do not show an empty Land chip when disconnected or already at latest.
        _land.Visible = session.HistoryPreviewActive || lookingAtPast;
        ApplyPowerChrome();
    }

    /// <summary>
    /// One filled control: Connect when off, Seal when on, Land only while looking at the past.
    /// </summary>
    private void ApplyPowerChrome()
    {
        var session = DocumentSession.ForDocument(_docSerial);
        var connected = !string.IsNullOrEmpty(session.ProjectId);
        _connect.Text = connected ? DoodCopy.Connected : DoodCopy.Connect;
        _connect.ToolTip = connected ? DoodCopy.TipConnected : DoodCopy.TipConnect;
        _seal.Enabled = connected;
        _sealName.Enabled = connected;

        if (_land.Visible)
        {
            EsiPanelTheme.StyleQuiet(_connect);
            EsiPanelTheme.StyleQuiet(_seal);
            EsiPanelTheme.StylePrimary(_land);
            return;
        }

        if (connected)
        {
            EsiPanelTheme.StyleQuiet(_connect);
            EsiPanelTheme.StylePrimary(_seal);
        }
        else
        {
            EsiPanelTheme.StylePrimary(_connect);
            EsiPanelTheme.StyleQuiet(_seal);
        }
    }

    private void OnConnect()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null)
        {
            _status.Text = DoodCopy.ConnectFailed;
            return;
        }

        _status.Text = DoodCopy.Connecting;
        ClearLinkedVaultCache();
        var result = ConnectService.Connect(doc, quiet: false);
        if (result != Result.Success)
        {
            var hint = EsiPlatformClient.LastLinkFailure;
            if (string.IsNullOrWhiteSpace(hint)
                && string.IsNullOrEmpty(DocumentSession.ForDocument(_docSerial).ProjectId))
            {
                // Fresh session often means "pick existing Esi vault" rather than auth failure.
                PopulateVaultAndSheets(DocumentSession.ForDocument(_docSerial));
                _status.Text = DoodCopy.ConnectPickVault;
            }
            else
            {
                _status.Text = string.IsNullOrWhiteSpace(hint)
                    ? DoodCopy.ConnectFailed
                    : $"{DoodCopy.ConnectEsiRequired} ({hint})";
            }
            ApplyPowerChrome();
            return;
        }

        ApplyPowerChrome();
        var session = DocumentSession.ForDocument(_docSerial);
        var title = !string.IsNullOrWhiteSpace(session.VaultDisplayTitle)
            && !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle)
            ? session.VaultDisplayTitle!.Trim()
            : BranchService.ShortVaultId(session.ProjectId);
        var host = EsiPlatformClient.ActiveProfileId ?? "Esi";
        _status.Text = string.IsNullOrWhiteSpace(session.EsiProjectId)
            ? DoodCopy.Connected
            : $"Connected · {title} on {host}";
        RefreshHistory();
    }

    private void OnMomentsLayer()
    {
        if (!string.IsNullOrEmpty(_sealFocusTipId))
            return;
        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = DoodCopy.ConnectFirst;
            return;
        }

        if (_grid.SelectedItem is HistoryRow row
            && (row.Kind == HistoryRowKind.Seal
                || row.Kind == HistoryRowKind.Working
                || row.Kind == HistoryRowKind.Moment))
        {
            OpenSelectedSealMoments();
            return;
        }

        var working = ChronicleRows().FirstOrDefault(r => r.Kind == HistoryRowKind.Working)
            ?? ChronicleRows().FirstOrDefault(r => r.Kind == HistoryRowKind.Seal);
        if (working is null)
        {
            _status.Text = "Model a bit, then open Moments.";
            return;
        }

        OpenSealOrWorking(session, working);
    }

    private void BindSealsRows(IEnumerable<HistoryRow> rows)
    {
        var list = rows as IList<HistoryRow> ?? rows.ToList();
        _grid.DataStore = list;
        if (!MomentsContentActive)
            SyncScrubFromGrid();
    }

    private void BindMomentsRows(IEnumerable<HistoryRow> rows)
    {
        var list = rows as IList<HistoryRow> ?? rows.ToList();
        _momentsGrid.DataStore = list;
        if (MomentsContentActive)
            SyncScrubFromGrid();
    }

    private void BindChronicleRows(IEnumerable<HistoryRow> rows)
    {
        // Optimistic / legacy single-bind: prefer Moments pane when it is the active story.
        if (MomentsContentActive)
            BindMomentsRows(rows);
        else
            BindSealsRows(rows);
    }

    private IList<HistoryRow> SealsRows()
    {
        if (_grid.DataStore is IList<HistoryRow> list) return list;
        if (_grid.DataStore is IEnumerable<HistoryRow> en) return en.ToList();
        return Array.Empty<HistoryRow>();
    }

    private IList<HistoryRow> MomentsRows()
    {
        if (_momentsGrid.DataStore is IList<HistoryRow> list) return list;
        if (_momentsGrid.DataStore is IEnumerable<HistoryRow> en) return en.ToList();
        return Array.Empty<HistoryRow>();
    }

    private IList<HistoryRow> ChronicleRows() =>
        MomentsContentActive ? MomentsRows() : SealsRows();

    private void SyncScrubFromGrid()
    {
        _suppressScrub = true;
        try
        {
            var list = ChronicleRows();
            var n = list.Count;
            _scrub.Enabled = n > 1 && OooRhinoFeature.LandEnabled;
            _scrub.MinValue = 0;
            _scrub.MaxValue = Math.Max(1, n - 1);
            if (n <= 1)
            {
                _scrub.Value = 0;
                return;
            }

            var idx = 0;
            if (ActiveChronicleGrid().SelectedItem is HistoryRow sel)
            {
                var found = -1;
                for (var i = 0; i < n; i++)
                {
                    if (string.Equals(list[i].RecordId, sel.RecordId, StringComparison.Ordinal))
                    {
                        found = i;
                        break;
                    }
                }
                if (found >= 0) idx = found;
            }

            // Left = oldest, right = newest (Chronicle). Grid is newest-first.
            _scrub.Value = n - 1 - idx;
        }
        finally
        {
            _suppressScrub = false;
        }
    }

    private void OnScrubChanged()
    {
        if (_suppressScrub || !OooRhinoFeature.LandEnabled) return;
        var list = ChronicleRows();
        if (list.Count == 0) return;
        var idx = list.Count - 1 - _scrub.Value;
        if (idx < 0) idx = 0;
        if (idx >= list.Count) idx = list.Count - 1;
        var row = list[idx];
        if (string.IsNullOrEmpty(row.RecordId)) return;

        // Premiere lesson: do not move list selection on every playhead tick (that causes lag).
        _pendingScrubRecordId = row.RecordId;
        SetPeekRecord(row.RecordId, row.Label, fromScrub: true);
        if (!_scrubIdleHooked)
        {
            _scrubIdleHooked = true;
            RhinoApp.Idle += OnScrubIdleApply;
        }
    }

    private void OnScrubIdleApply(object? sender, EventArgs e)
    {
        RhinoApp.Idle -= OnScrubIdleApply;
        _scrubIdleHooked = false;
        var id = _pendingScrubRecordId;
        if (string.IsNullOrEmpty(id)) return;
        var list = ChronicleRows();
        HistoryRow? row = null;
        for (var i = 0; i < list.Count; i++)
        {
            if (string.Equals(list[i].RecordId, id, StringComparison.Ordinal))
            {
                row = list[i];
                break;
            }
        }
        if (row is null) return;
        PreviewHistoryRow(row, fromHover: true);
    }

    private void OnScrubDragEnded()
    {
        _scrubDragging = false;
        // One selection sync when the finger lifts (Resolve / FCP playhead settle).
        var list = ChronicleRows();
        if (list.Count == 0) return;
        var idx = list.Count - 1 - _scrub.Value;
        if (idx < 0) idx = 0;
        if (idx >= list.Count) idx = list.Count - 1;
        _suppressPreview = true;
        try { _grid.SelectRow(idx); }
        catch { /* host */ }
        _suppressPreview = false;
        if (list[idx] is HistoryRow row && !string.IsNullOrEmpty(row.RecordId))
            SetPeekRecord(row.RecordId, row.Label, fromScrub: true);
    }

    private static string HostModelChipLabel(OooHostModelDto? model)
    {
        var raw = (model?.Label ?? HostModelSelection.ActiveModelId ?? "Echo").Trim();
        var cut = raw.IndexOf(" 1.", StringComparison.Ordinal);
        if (cut > 0) raw = raw.Substring(0, cut);
        if (raw.Equals("echo", StringComparison.OrdinalIgnoreCase)) return "Echo";
        return raw;
    }

    private void SyncModelChip()
    {
        var models = HostModelSelection.Models;
        var active = models.FirstOrDefault(m =>
            string.Equals(m.Id, HostModelSelection.ActiveModelId, StringComparison.OrdinalIgnoreCase));
        _modelChip.Text = HostModelChipLabel(active);
        EsiPanelTheme.StyleChip(_modelChip, false);
    }

    private void ShowHostModelMenu()
    {
        var menu = new ContextMenu();
        var models = HostModelSelection.Models;
        var any = false;
        foreach (var m in models.Where(m => m.Entitled))
        {
            any = true;
            var id = m.Id;
            var item = new ButtonMenuItem { Text = HostModelChipLabel(m) };
            if (string.Equals(id, HostModelSelection.ActiveModelId, StringComparison.OrdinalIgnoreCase))
                item.Text += "  ·";
            item.Click += (_, _) =>
            {
                _suppressHostModel = true;
                try { _hostModel.SelectedKey = id; }
                finally { _suppressHostModel = false; }
                OnHostModelChanged();
            };
            menu.Items.Add(item);
        }
        foreach (var m in models.Where(m => !m.Entitled))
        {
            any = true;
            menu.Items.Add(new ButtonMenuItem
            {
                Text = $"{HostModelChipLabel(m)}  locked",
                Enabled = false,
            });
        }
        if (!any)
        {
            menu.Items.Add(new ButtonMenuItem
            {
                Text = "Connect to load models",
                Enabled = false,
            });
        }
        try { menu.Show(_modelChip); }
        catch { /* Eto host */ }
    }



    public void DocumentChanged(uint documentSerialNumber) => RefreshHistory();



    public void PanelShown(uint documentSerialNumber, ShowPanelReason reason) => RefreshHistory();



    public void PanelHidden(uint documentSerialNumber, ShowPanelReason reason) { }



    public void PanelClosing(uint documentSerialNumber, bool onCloseDocument) =>

        HistoryPanelHost.Unregister(this);



    /// <summary>Hover a Seal/Moment → soft peek. Click commits black Here.</summary>
    private void OnGridMouseMove(object? sender, MouseEventArgs e)
    {
        if (!OooRhinoFeature.LandEnabled || _suppressPreview) return;
        if (e.Buttons != MouseButtons.None) return; // dragging / click in progress
        HistoryRow? row = null;
        try
        {
            var grid = sender as GridView ?? _grid;
            var cell = grid.GetCellAt(e.Location);
            row = cell?.Item as HistoryRow;
        }
        catch
        {
            return;
        }
        if (row is null || string.IsNullOrEmpty(row.RecordId)) return;
        if (string.Equals(_hoverPreviewRecordId, row.RecordId, StringComparison.Ordinal))
            return;
        PreviewHistoryRow(row, fromHover: true);
    }

    private void OnGridMouseLeave(object? sender, MouseEventArgs e)
    {
        if (_scrubDragging) return;
        // Leave list: drop amber peek back to blue Here (or clear).
        if (!string.IsNullOrEmpty(_hereRecordId))
        {
            SetPeekRecord(_hereRecordId, null, fromScrub: false);
            var list = ChronicleRows();
            for (var i = 0; i < list.Count; i++)
            {
                if (!string.Equals(list[i].RecordId, _hereRecordId, StringComparison.Ordinal))
                    continue;
                PreviewHistoryRow(list[i], fromHover: true);
                break;
            }
        }
        else
        {
            ClearPeekVisual();
        }
    }

    private void OnGridCellFormatting(object? sender, GridCellFormatEventArgs e)
    {
        if (e.Item is not HistoryRow row) return;
        var id = row.RecordId;
        var isHere = !string.IsNullOrEmpty(_hereRecordId)
            && string.Equals(id, _hereRecordId, StringComparison.Ordinal);
        var isPeek = !string.IsNullOrEmpty(_peekRecordId)
            && string.Equals(id, _peekRecordId, StringComparison.Ordinal)
            && !isHere;

        if (isHere)
        {
            e.BackgroundColor = EsiPanelTheme.HereBg;
            e.ForegroundColor = EsiPanelTheme.HereFg;
            return;
        }
        if (isPeek)
        {
            e.BackgroundColor = EsiPanelTheme.PeekBg;
            e.ForegroundColor = EsiPanelTheme.PeekFg;
            return;
        }
        if ((row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working) && !row.Nested)
        {
            e.BackgroundColor = EsiPanelTheme.SealRowBg;
            e.ForegroundColor = EsiPanelTheme.Text;
            return;
        }
        if (row.Nested)
            e.ForegroundColor = EsiPanelTheme.Muted;
    }

    /// <summary>Seal (left) opens Moments (right). Moment click commits black Here.</summary>
    private void OnGridCellClick(object? sender, GridCellMouseEventArgs e)
    {
        if (e.Buttons != MouseButtons.Primary) return;
        if (e.Item is not HistoryRow row) return;
        var fromMoments = ReferenceEquals(sender, _momentsGrid);
        if (!fromMoments
            && (row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working)
            && !row.Nested)
        {
            OpenSealOrWorking(DocumentSession.ForDocument(_docSerial), row);
            return;
        }

        if (!OooRhinoFeature.LandEnabled || _suppressPreview) return;
        CommitHistoryRow(row);
    }

    /// <summary>↑↓ scrub → preview only (same as hover).</summary>
    private void OnRowSelected()
    {
        if (SelectedHistoryRow() is not HistoryRow row) return;
        PreviewHistoryRow(row, fromHover: false);
        UpdateHistoryTabChrome();
    }

    private void PreviewHistoryRow(HistoryRow row, bool fromHover)
    {
        if (!OooRhinoFeature.LandEnabled || _suppressPreview) return;
        if (string.IsNullOrEmpty(row.RecordId)) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (session.CommandCaptureDepth > 0)
        {
            session.ViewingRecordId = row.RecordId;
            _hoverPreviewRecordId = row.RecordId;
            SetPeekRecord(row.RecordId, row.Label, fromScrub: false);
            _status.Text =
                $"Selected {row.Label} - finish the active command, then click to travel back";
            return;
        }

        if (IsAlreadyShowing(session, row.RecordId))
        {
            _hoverPreviewRecordId = row.RecordId;
            SetPeekRecord(row.RecordId, row.Label, fromScrub: false);
            return;
        }

        if (session.CompareActive)
        {
            session.CompareLookingRecordId = row.RecordId;
            session.CompareLookingLabel = LookingLabelFor(session, row.RecordId, row.Label);
            TravelToRecord(row.RecordId, session.CompareLookingLabel, previewOnly: true);
            _hoverPreviewRecordId = row.RecordId;
            SetPeekRecord(row.RecordId, row.Label, fromScrub: false);
            UpdateCompareChrome(session);
            SyncLookSealSelection(session);
            return;
        }

        // Hover / ↑↓ / scrub: cache-only peek so moving between Seals stays ~0s (no cold Land wait).
        var label = RowTravelLabel(session, row);
        TravelToRecord(row.RecordId, label, previewOnly: true, cacheOnly: true);
        _hoverPreviewRecordId = row.RecordId;
        SetPeekRecord(row.RecordId, label, fromScrub: _scrubDragging || fromHover);
        if (fromHover
            && _historyTab == HistoryTabKind.Seals
            && string.IsNullOrEmpty(_sealFocusTipId)
            && (row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working))
        {
            _status.Text = row.Kind == HistoryRowKind.Working
                ? "Working · click to open moments"
                : $"{label} · click to open moments";
        }
    }

    private string RowTravelLabel(DocumentSession session, HistoryRow row)
    {
        if (row.Kind == HistoryRowKind.Working)
            return "Working (unsealed)";
        if (_historyTab == HistoryTabKind.Seals
            && string.IsNullOrEmpty(_sealFocusTipId)
            && row.Kind == HistoryRowKind.Seal)
            return LookingLabelFor(session, row.RecordId, row.Label);
        return row.Label;
    }

    private void CommitHistoryRow(HistoryRow row)
    {
        if (!OooRhinoFeature.LandEnabled || _suppressPreview) return;
        if (string.IsNullOrEmpty(row.RecordId)) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (session.CommandCaptureDepth > 0)
        {
            session.ViewingRecordId = row.RecordId;
            SetHereRecord(row.RecordId, row.Label);
            _status.Text =
                $"Selected {row.Label} - finish the active command, then click again to travel back";
            return;
        }

        if (session.CompareActive)
        {
            // Compare Looking stays a preview peek (never hard-locks past-edit on Looking).
            session.CompareLookingRecordId = row.RecordId;
            session.CompareLookingLabel = LookingLabelFor(session, row.RecordId, row.Label);
            TravelToRecord(row.RecordId, session.CompareLookingLabel, previewOnly: true);
            _hoverPreviewRecordId = row.RecordId;
            SetPeekRecord(row.RecordId, session.CompareLookingLabel, fromScrub: false);
            UpdateCompareChrome(session);
            SyncLookSealSelection(session);
            return;
        }

        if (IsAlreadyShowing(session, row.RecordId) && !session.HistoryPreviewActive)
        {
            SetHereRecord(row.RecordId, row.Label);
            if (session.LastLandSkipped != 0)
            {
                _status.Text =
                    $"At {row.Label}. Last Land skipped geometry - click Land here to retry "
                    + "(auto-retry disabled; keeps Rhino responsive).";
            }
            else
            {
                _status.Text = $"Already at {row.Label}.";
            }
            return;
        }

        // Click = Here: same Echo stage as hover (0 s, never Lands). Working becomes this moment
        // only on Land, Return to latest, or the first geometry command from here (LazyLandOnEdit).
        var label = RowTravelLabel(session, row);
        TravelToRecord(row.RecordId, label, previewOnly: false, cacheOnly: true);
        _hoverPreviewRecordId = row.RecordId;
        SetHereRecord(row.RecordId, label);
        if (session.WorkingIs(row.RecordId))
            _status.Text = $"Here: {label} - this is your Working geometry.";
        else if (SealGeometryCache.IsActiveRecord(session.ProjectId, row.RecordId))
            _status.Text = $"Here: {label} - model from here (it becomes Working on your first edit) or press Land.";
    }

    private void SetPeekRecord(string recordId, string? label, bool fromScrub)
    {
        if (string.Equals(_peekRecordId, recordId, StringComparison.Ordinal))
        {
            UpdateScrubStateLabel(peek: true, label);
            return;
        }
        _peekRecordId = recordId;
        UpdateScrubStateLabel(peek: true, label);
        InvalidateHistoryChrome();
        _ = fromScrub;
    }

    private void SetHereRecord(string recordId, string? label)
    {
        _hereRecordId = recordId;
        _peekRecordId = recordId;
        UpdateScrubStateLabel(peek: false, label);
        InvalidateHistoryChrome();
    }

    private void ClearPeekVisual()
    {
        if (_peekRecordId is null) return;
        _peekRecordId = null;
        UpdateScrubStateLabel(peek: false, null);
        InvalidateHistoryChrome();
    }

    private void UpdateScrubStateLabel(bool peek, string? label)
    {
        if (string.IsNullOrEmpty(label) && !string.IsNullOrEmpty(_peekRecordId))
        {
            var list = ChronicleRows();
            for (var i = 0; i < list.Count; i++)
            {
                if (!string.Equals(list[i].RecordId, _peekRecordId, StringComparison.Ordinal))
                    continue;
                label = list[i].Label;
                break;
            }
        }

        if (string.IsNullOrEmpty(label))
        {
            _scrubState.Text = "Amber = peek · Blue = here (click to stay)";
            _scrubState.TextColor = EsiPanelTheme.Muted;
            return;
        }

        if (peek
            && !string.IsNullOrEmpty(_hereRecordId)
            && !string.Equals(_peekRecordId, _hereRecordId, StringComparison.Ordinal))
        {
            _scrubState.Text = $"Peek · {label}";
            _scrubState.TextColor = EsiPanelTheme.PeekFg;
        }
        else
        {
            _scrubState.Text = $"Here · {label}";
            _scrubState.TextColor = EsiPanelTheme.HereFg;
        }
    }

    private void InvalidateHistoryChrome()
    {
        try { _grid.Invalidate(); }
        catch { /* Eto host */ }
        try { _momentsGrid.Invalidate(); }
        catch { /* Eto host */ }
    }

    private static bool IsAlreadyShowing(DocumentSession session, string recordId)
    {
        return string.Equals(session.ViewingRecordId, recordId, StringComparison.Ordinal)
            && (string.Equals(session.LandedRecordId, recordId, StringComparison.Ordinal)
                || (session.LandedRecordId is null
                    && !session.HistoryPreviewActive
                    && string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal)));
    }

    private void BuildSealContextMenu()
    {
        var open = new ButtonMenuItem { Text = "Open moments" };
        open.Click += (_, _) => OpenSelectedSealMoments();
        var rename = new ButtonMenuItem { Text = "Rename Seal…" };
        rename.Click += (_, _) => RenameSelectedSeal();
        var back = new ButtonMenuItem { Text = "← Seals list" };
        back.Click += (_, _) => CloseSealOpen();
        _grid.ContextMenu = new ContextMenu { Items = { open, rename, back } };
    }

    private void OnGridMouseUp(object? sender, MouseEventArgs e)
    {
        if (e.Buttons != MouseButtons.Alternate) return;
        // Right-click selects the row under the pointer so the menu acts on it.
        // Eto GridView updates SelectedItem before MouseUp in practice.
        if (_grid.ContextMenu is null) return;
        UpdateSealContextMenuEnabled();
    }

    /// <summary>
    /// History Switcher keys: S Seals · M Moments · ↑↓ scrub · Enter travel · ← back · → open.
    /// </summary>
    private void OnGridKeyDown(object? sender, KeyEventArgs e)
    {
        if (_sealName.HasFocus) return;
        var session = DocumentSession.ForDocument(_docSerial);

        // Tab jumps (Switcher HUD).
        if (e.Key == Keys.S || e.Key == Keys.D1)
        {
            e.Handled = true;
            SetHistoryTab(HistoryTabKind.Seals);
            EnterSwitcherMode(flash: true);
            return;
        }
        if (e.Key == Keys.M || e.Key == Keys.D2)
        {
            e.Handled = true;
            OnMomentsLayer();
            EnterSwitcherMode(flash: true);
            return;
        }

        if (e.Key == Keys.Enter)
        {
            if (SelectedHistoryRow() is HistoryRow commitRow)
            {
                e.Handled = true;
                CommitHistoryRow(commitRow);
            }
            return;
        }

        if (e.Key == Keys.Escape)
        {
            e.Handled = true;
            if (!string.IsNullOrEmpty(_sealFocusTipId))
                CloseSealOpen();
            else
                _status.Text = "History Switcher · S Seals · M Moments · ↑↓ scrub · Enter travel";
            return;
        }

        if (session.CommandCaptureDepth > 0
            && (e.Key == Keys.Up || e.Key == Keys.Down))
        {
            // Mid-command: allow selection move only (PreviewHistoryRow already gates).
            return;
        }

        if (e.Key == Keys.Left)
        {
            if (!string.IsNullOrEmpty(_sealFocusTipId))
            {
                e.Handled = true;
                CloseSealOpen();
            }
            return;
        }

        if (e.Key == Keys.Right)
        {
            if (string.IsNullOrEmpty(_sealFocusTipId)
                && _grid.SelectedItem is HistoryRow row
                && (row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working))
            {
                e.Handled = true;
                OpenSealOrWorking(session, row);
            }
            return;
        }

        if (e.Key != Keys.Up && e.Key != Keys.Down) return;
        var grid = sender as GridView ?? ActiveChronicleGrid();
        if (grid.DataStore is not System.Collections.Generic.IEnumerable<HistoryRow> store) return;
        var list = store.ToList();
        if (list.Count == 0) return;

        var idx = grid.SelectedItem is HistoryRow sel
            ? list.FindIndex(r => string.Equals(r.RecordId, sel.RecordId, StringComparison.Ordinal))
            : -1;
        if (e.Key == Keys.Up)
            idx = idx <= 0 ? 0 : idx - 1;
        else
            idx = idx < 0 ? 0 : Math.Min(list.Count - 1, idx + 1);

        e.Handled = true;
        _suppressPreview = true;
        grid.SelectRow(idx);
        _suppressPreview = false;
        OnRowSelected();
        SyncScrubFromGrid();
    }

    /// <summary>Focus the History Switcher list and show keyboard chrome.</summary>
    internal void EnterSwitcherMode(bool flash = false)
    {
        try { ActiveChronicleGrid().Focus(); }
        catch { /* Eto host may not focus */ }
        UpdateHistoryTabChrome();
        _ = flash;
        _status.Text = "Seals left · Moments right · ⟨ collapses Moments";
    }

    private void UpdateSealContextMenuEnabled()
    {
        if (_grid.ContextMenu is null) return;
        var row = _grid.SelectedItem as HistoryRow;
        var session = DocumentSession.ForDocument(_docSerial);
        var isSealList = _historyTab == HistoryTabKind.Seals && string.IsNullOrEmpty(_sealFocusTipId);
        var canOpen = row is not null
            && isSealList
            && (row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working)
            && !string.IsNullOrEmpty(row.RecordId);
        var canRename = row is not null
            && !string.IsNullOrEmpty(session.ProjectId)
            && SealStore.TryGet(session.ProjectId!, row.RecordId, out _);
        var spanOpen = !string.IsNullOrEmpty(_sealFocusTipId);

        if (_grid.ContextMenu.Items.Count >= 3)
        {
            _grid.ContextMenu.Items[0].Enabled = canOpen;
            _grid.ContextMenu.Items[1].Enabled = canRename;
            _grid.ContextMenu.Items[2].Enabled = spanOpen;
        }
        else if (_grid.ContextMenu.Items.Count >= 2)
        {
            _grid.ContextMenu.Items[0].Enabled = canRename;
            _grid.ContextMenu.Items[1].Enabled = spanOpen;
        }
    }

    private void OpenSelectedSealMoments()
    {
        if (_grid.SelectedItem is not HistoryRow row) return;
        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        if (row.Kind == HistoryRowKind.Seal || row.Kind == HistoryRowKind.Working)
        {
            if (row.Nested)
            {
                var chapter = FindChapterFor(row);
                if (chapter is not null)
                    OpenSealOrWorking(session, chapter);
                return;
            }

            OpenSealOrWorking(session, row);
            return;
        }

        var parent = FindChapterFor(row);
        if (parent is not null)
        {
            OpenSealOrWorking(session, parent);
            return;
        }

        if (SealStore.TryGet(session.ProjectId!, row.RecordId, out _))
        {
            OpenSealOrWorking(session, new HistoryRow
            {
                RecordId = row.RecordId,
                Label = row.Label,
                Time = row.Time,
                Actor = row.Actor,
                Kind = HistoryRowKind.Seal,
            });
        }
    }

    private HistoryRow? FindChapterFor(HistoryRow row)
    {
        var list = ChronicleRows();
        var idx = -1;
        for (var i = 0; i < list.Count; i++)
        {
            if (ReferenceEquals(list[i], row)
                || string.Equals(list[i].RecordId, row.RecordId, StringComparison.Ordinal)
                    && list[i].Kind == row.Kind)
            {
                idx = i;
                break;
            }
        }

        for (var i = idx; i >= 0; i--)
        {
            if (!list[i].Nested
                && (list[i].Kind == HistoryRowKind.Seal || list[i].Kind == HistoryRowKind.Working))
                return list[i];
        }

        return list.FirstOrDefault(r =>
            !r.Nested && (r.Kind == HistoryRowKind.Working || r.Kind == HistoryRowKind.Seal));
    }

    private void RenameSelectedSeal()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var session = DocumentSession.ForDocument(_docSerial);
        if (_grid.SelectedItem is not HistoryRow row
            || string.IsNullOrEmpty(session.ProjectId)
            || !SealStore.TryGet(session.ProjectId!, row.RecordId, out var entry))
        {
            _status.Text = "Select a Seal row to rename.";
            return;
        }

        var gs = new global::Rhino.Input.Custom.GetString();
        gs.SetCommandPrompt("Rename Seal");
        gs.SetDefaultString(entry.Name);
        gs.AcceptNothing(true);
        var get = gs.Get();
        if (get == global::Rhino.Input.GetResult.Cancel) return;
        var name = get == global::Rhino.Input.GetResult.Nothing
            ? entry.Name
            : (gs.StringResult() ?? "").Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            _status.Text = "Seal name cannot be empty.";
            return;
        }

        if (!SoftSealService.TryRename(session, row.RecordId, name, doc))
        {
            _status.Text = "Could not rename Seal.";
            return;
        }

        _pendingSelectSealId = row.RecordId;
        _status.Text = $"Seal renamed to \"{name}\".";
    }

    private void SetHistoryTab(HistoryTabKind tab)
    {
        var leavingSpan = !string.IsNullOrEmpty(_sealFocusTipId);
        _historyTab = tab;
        // Moments = full capture log. Seals tab click always returns to the Seal list.
        _sealFocusTipId = null;
        if (leavingSpan)
        {
            var session = DocumentSession.ForDocument(_docSerial);
            // Tip = Working geometry only (never tip-cache Activate overlay).
            ResumeWorkingCapture(session);
        }
        UpdateHistoryTabChrome();
        RefreshHistory();
        _status.Text = tab == HistoryTabKind.Moments
            ? "Moments"
            : "Seals";
    }

    private void CloseSealOpen()
    {
        _sealFocusTipId = null;
        _historyTab = HistoryTabKind.Seals;
        UpdateHistoryTabChrome();
        var session = DocumentSession.ForDocument(_docSerial);
        ResumeWorkingCapture(session);
        RefreshHistory();
        _status.Text = "Seals";
    }

    private void UpdateHistoryTabChrome()
    {
        var open = !string.IsNullOrEmpty(_sealFocusTipId);
        _tabSeals.Visible = true;
        _tabMoments.Visible = true;
        _tabSeals.Text = "Seals";
        if (_historyTab == HistoryTabKind.Moments)
            _tabMoments.Text = "Moments";
        else if (open && string.Equals(_sealFocusTipId, WorkingFocusKey, StringComparison.Ordinal))
            _tabMoments.Text = "Working";
        else if (open)
            _tabMoments.Text = "Moments";
        else
            _tabMoments.Text = "Moments";

        // Left pane is always Seals; right pane ink when Moments content is active.
        EsiPanelTheme.StyleTab(_tabSeals, true);
        EsiPanelTheme.StyleTab(_tabMoments, MomentsContentActive);
        ApplyMomentsPaneChrome();

        _tabThisSeal.Visible = false;
        _openSpan.Visible = false;

        // Split keeps Seals visible — back only clears the Moments focus.
        _backSeals.Text = "Clear";
        _backSeals.Visible = open && !_momentsCollapsed;
        EsiPanelTheme.StyleTab(_backSeals, false);
        UpdateComposerChrome();
    }

    private void OpenSealOrWorking(DocumentSession session, HistoryRow row)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return;
        if (string.IsNullOrEmpty(row.RecordId))
        {
            _status.Text = "Nothing to open yet - model first, then Seal.";
            return;
        }

        var isWorking = row.Kind == HistoryRowKind.Working;
        _sealFocusTipId = isWorking ? WorkingFocusKey : row.RecordId;
        // Seals stay on the left; Moments open on the right (expand if collapsed).
        _historyTab = HistoryTabKind.Seals;
        _momentsCollapsed = false;
        UpdateHistoryTabChrome();

        RefreshHistory();

        var landId = row.RecordId;
        var label = isWorking
            ? "Working (unsealed)"
            : LookingLabelFor(session, row.RecordId, row.Label);
        // HARD LOCK: opening a Seal/Working span is scrub navigation — cache/warm only.
        // Never cold Land here (that misplaced tip geometry between Seals). Click travels.
        TravelToRecord(landId, label, previewOnly: true, cacheOnly: true);

        // Warm the whole drill (bounded) so ↑↓ / hover inside it never waits on a cold build.
        PrefetchDrillMoments(session);

        var gridCount = (_momentsGrid.DataStore as System.Collections.ICollection)?.Count ?? 0;
        _status.Text = isWorking
            ? $"Working · {gridCount} moments · hover to peek · click to stay"
            : $"{label} · {gridCount} moments · hover to peek · click to stay";
    }

    private const int DrillPrefetchCap = 40;

    private void PrefetchDrillMoments(DocumentSession session)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null || string.IsNullOrEmpty(session.ProjectId)) return;
        if (_momentsGrid.DataStore is not System.Collections.Generic.IEnumerable<HistoryRow> store) return;
        var count = 0;
        foreach (var row in store)
        {
            if (count >= DrillPrefetchCap) break;
            var id = row.RecordId;
            if (string.IsNullOrWhiteSpace(id) || id.StartsWith("(", StringComparison.Ordinal)) continue;
            if (session.WorkingIs(id)) continue;
            SealWarmQueue.Enqueue(doc, session, id, SealWarmQueue.Priority.Neighbor);
            count++;
        }
    }

    /// <summary>
    /// Hybrid EchoHistory API: Hover / ↑↓ / click use cacheOnly → <see cref="EchoHistory.ShowMode.Preview"/>
    /// (warm Activate only, never cold Land). Click / commit → <see cref="EchoHistory.ShowMode.Commit"/>
    /// (warm Activate if ready, else cold Land as last resort). Land is the sole Echo → Working write.
    /// </summary>
    private void TravelToRecord(
        string recordId, string label, bool previewOnly, bool cacheOnly = false, bool explicitLand = false)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var session = DocumentSession.ForDocument(_docSerial);
        if (doc is null || string.IsNullOrEmpty(session.ProjectId))
        {
            if (cacheOnly) return;
            ApplyLand(recordId, label, force: true, previewOnly);
            return;
        }

        EnqueueNeighborWarm(doc, session, recordId);
        // Label first so the single flag owner (SetCanvasWorking / SetCanvasEchoStage) sees it.
        session.LandedRecordLabel = label;

        var mode = explicitLand
            ? EchoHistory.ShowMode.Land
            : cacheOnly ? EchoHistory.ShowMode.Preview : EchoHistory.ShowMode.Commit;
        var result = EchoHistory.Show(doc, session, recordId, mode, TryApplyLand, label);

        switch (result.Status)
        {
            case EchoHistory.ShowStatus.Ready:
                ApplyTravelSticky(session, recordId, label, previewOnly);
                _status.Text = previewOnly
                    ? $"Peek: {label} · {result.ElapsedMs}ms"
                    : $"Here: {label} · {result.ElapsedMs}ms";
                // Peek never steals the blue selection row (Premiere / Resolve: playhead ≠ select).
                if (!previewOnly)
                {
                    _hereRecordId = recordId;
                    _peekRecordId = recordId;
                    _suppressPreview = true;
                    HighlightRow(recordId);
                    _suppressPreview = false;
                    UpdateScrubStateLabel(peek: false, label);
                    InvalidateHistoryChrome();
                }
                else
                {
                    SetPeekRecord(recordId, label, fromScrub: _scrubDragging);
                }
                return;

            case EchoHistory.ShowStatus.Warming:
                session.ViewingRecordId = recordId;
                var warm = SealWarmQueue.StatusLine;
                // Honest lag: the canvas still shows the previous moment until this one is built.
                _status.Text = warm is null
                    ? $"Loading {label}… canvas still shows the previous moment"
                    : $"Loading {label}… {warm}";
                _scrubState.Text = $"Loading · {label}";
                _scrubState.TextColor = EsiPanelTheme.Muted;
                return;

            case EchoHistory.ShowStatus.Landed:
                // EchoHistory.Show already promoted the viewport into the warm cache and set status
                // via TryApplyLand (our landCommit callback); just emit the cold-path metric here.
                if (result.Land is { Ok: true } ok)
                {
                    EsiPlatformClient.EmitFireAndForget("land.rebuild_ms", new Dictionary<string, object>
                    {
                        ["vault_id"] = session.ProjectId ?? "",
                        ["record_id"] = recordId,
                        ["ms"] = result.ElapsedMs,
                        ["applied"] = ok.Applied,
                        ["path"] = "cold",
                    });
                }
                return;

            case EchoHistory.ShowStatus.Failed:
            default:
                if (!string.IsNullOrEmpty(result.Error))
                    _status.Text = $"Land failed: {result.Error}";
                return;
        }
    }

    private void ApplyTravelSticky(
        DocumentSession session, string recordId, string label, bool previewOnly)
    {
        // Flags are owned by SetCanvasWorking / SetCanvasEchoStage (DocumentSession.CanvasTruthRule);
        // the panel only refreshes chrome. A Here overlay stays a stage (HistoryPreviewActive) so
        // Undo skip and lazy Land keep working.
        _ = recordId;
        _ = previewOnly;
        session.LandedRecordLabel = label;
        UpdateComposerChrome();
    }

    private void EnqueueNeighborWarm(RhinoDoc doc, DocumentSession session, string recordId)
    {
        // Prefetch from the grid the user is actually scrubbing (Moments drill on the right,
        // Seals on the left). Reading only _grid made every Moments scrub a cold Warming hit.
        List<HistoryRow>? list = null;
        var idx = -1;
        if (_momentsGrid.DataStore is System.Collections.Generic.IEnumerable<HistoryRow> momentStore)
        {
            list = momentStore.ToList();
            idx = list.FindIndex(r => string.Equals(r.RecordId, recordId, StringComparison.Ordinal));
        }
        if (idx < 0 && _grid.DataStore is System.Collections.Generic.IEnumerable<HistoryRow> store)
        {
            list = store.ToList();
            idx = list.FindIndex(r => string.Equals(r.RecordId, recordId, StringComparison.Ordinal));
        }
        if (list is null || idx < 0) return;
        // Prefetch a wider window while scrubbing so drag feels continuous.
        var radius = _scrubDragging ? 4 : 1;
        for (var i = Math.Max(0, idx - radius); i <= Math.Min(list.Count - 1, idx + radius); i++)
        {
            if (i == idx) continue;
            var id = list[i].RecordId;
            if (string.IsNullOrWhiteSpace(id) || id.StartsWith("(", StringComparison.Ordinal)) continue;
            SealWarmQueue.Enqueue(doc, session, id, SealWarmQueue.Priority.Neighbor);
        }
    }

    /// <summary>
    /// Exit Echo preview and resume Working tip capture.
    /// HARD LOCK: never Lands / rebuilds geometry. Always Clear stage (restore Working,
    /// hide cache, rebind identity) — flags-only left scrub geometry on screen after Seal.
    /// </summary>
    private void ResumeWorkingCapture(DocumentSession session, bool landTip = false)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is not null)
            EchoHistory.Clear(doc, session);
        else
        {
            BranchService.ClearPastEditSticky(session);
            CaptureService.CancelPendingPastEdit("working tip");
        }
        // landTip ignored on purpose - GeometryLock.Rule
        _ = landTip;
    }

    private void OnSeal()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null)
        {
            _status.Text = DoodCopy.ConnectFirst;
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            OnConnect();
            session = DocumentSession.ForDocument(_docSerial);
            if (string.IsNullOrEmpty(session.ProjectId))
            {
                _status.Text = DoodCopy.ConnectFirst;
                return;
            }
        }

        // Seal is local (+ Esi mirror). Allowed while Core sync is paused; Land is not.

        // Seal always names the Working tip (head). Selected Seal/span rows must not
        // re-seal an old tip and hide new unsealed work.
        string? recordId = null;
        string? defaultLabel = null;
        try
        {
            var hist = RecoverHistory.LoadMerged(plugin.Client, session.ProjectId!, session.TimelineId);
            session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, hist);
            recordId = hist.TimelineHead ?? session.TimelineHead;
            if (!string.IsNullOrEmpty(recordId))
            {
                var tipEntry = hist.Entries?.FirstOrDefault(e =>
                    string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
                defaultLabel = tipEntry?.Label;
            }
        }
        catch
        {
            recordId = session.TimelineHead;
            defaultLabel = session.LandedRecordLabel;
        }

        if (string.IsNullOrEmpty(recordId))
        {
            _status.Text = "Nothing to seal - model a bit so a tip exists, then Seal.";
            return;
        }

        // Prefer session tip (includes local journal) when Core history is stale / sync paused.
        if (!string.IsNullOrEmpty(session.TimelineHead)
            && !string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal))
        {
            recordId = session.TimelineHead;
            defaultLabel = session.LandedRecordLabel ?? defaultLabel;
        }

        if (SealStore.TryGet(session.ProjectId!, recordId!, out var already))
        {
            // Same tip already sealed: always refuse (SoftSealService.NoSilentRenameRule).
            // The old "unsealed working after tip" probe failed open when the tip was a local
            // journal id or the Seal sat on another sheet id, and Upsert then renamed the
            // previous Seal instead of making a new one.
            ResumeWorkingCapture(session);
            _historyTab = HistoryTabKind.Seals;
            _sealFocusTipId = null;
            UpdateHistoryTabChrome();
            RefreshHistory();
            _status.Text = SoftSealService.AlreadySealedMessage(already.Name, session.AccessPaused);
            return;
        }

        var typed = (_sealName.Text ?? "").Trim();
        var name = typed.Length > 0
            ? typed
            : (StripHistoryPrefixes(defaultLabel) ?? DoodCopy.DefaultSealName());

        // Leave preview sticky only - never Land (geometry hard lock).
        ResumeWorkingCapture(session);

        if (!SoftSealService.TrySeal(session, recordId!, name, doc: doc))
        {
            _status.Text = SoftSealService.LastRefusal ?? "Seal name cannot be empty.";
            return;
        }

        _sealName.Text = "";
        _status.Text = $"Seal \"{name}\" - geometry unchanged. Keep modeling.";
    }

    /// <summary>Called from SoftSealService so a new Seal appears without manual Refresh.</summary>
    internal void OnSealCreated(string recordId, string name)
    {
        var session = DocumentSession.ForDocument(_docSerial);
        _historyTab = HistoryTabKind.Seals;
        _sealFocusTipId = null;
        // Highlight under suppress only. Never preview-Land the tip after Seal
        // (geometry hard lock: canvas already is this moment).
        _pendingSelectSealId = recordId;
        ResumeWorkingCapture(session);
        UpdateHistoryTabChrome();
        UpdateAutoSealChrome();
        RefreshHistory();
        ResumeWorkingCapture(session);
        session.ViewingRecordId = recordId;
        _status.Text =
            $"Seal \"{name}\" now names this Moment; no duplicate snapshot was created. "
            + $"Geometry unchanged ({GeometryLock.Rule}).";
    }

    /// <summary>
    /// Project a journaled capture into the visible list without waiting for the intentionally
    /// deferred remote History reload. This is display-only; the journal/Core remain authoritative.
    /// </summary>
    internal void OnMomentCaptured(
        string projectId,
        string recordId,
        string? label,
        string? actor,
        string timestamp)
    {
        var session = DocumentSession.ForDocument(_docSerial);
        if (!string.Equals(session.ProjectId, projectId, StringComparison.Ordinal)) return;

        var moment = new HistoryRow
        {
            RecordId = recordId,
            Time = timestamp,
            Label = string.IsNullOrWhiteSpace(label) ? recordId : label!,
            Actor = actor ?? "rhino-user",
            Kind = HistoryRowKind.Moment,
        };

        var showingFullMoments = _historyTab == HistoryTabKind.Moments;
        var showingWorkingSpan = string.Equals(
            _sealFocusTipId,
            WorkingFocusKey,
            StringComparison.Ordinal);
        if (showingFullMoments || showingWorkingSpan)
        {
            var momentRows = MomentsRows().ToList();
            if (momentRows.Any(r => string.Equals(r.RecordId, recordId, StringComparison.Ordinal)))
                return;
            if (!_optimisticMomentIds.Add(recordId)) return;
            momentRows.RemoveAll(r => string.IsNullOrEmpty(r.RecordId));
            momentRows.Add(moment);
            _suppressPreview = true;
            try { BindMomentsRows(momentRows); }
            finally { _suppressPreview = false; }
            _status.Text = $"Moment captured: {moment.Label} · ready locally; cloud sync continues in background.";
            return;
        }

        // On the Seals list (left), expose new work immediately without inventing a Seal.
        if (_historyTab == HistoryTabKind.Seals && string.IsNullOrEmpty(_sealFocusTipId))
        {
            var sealRows = SealsRows().ToList();
            if (sealRows.Any(r =>
                    r.Kind == HistoryRowKind.Working
                    && string.Equals(r.RecordId, recordId, StringComparison.Ordinal)))
                return;
            if (!_optimisticMomentIds.Add(recordId)) return;
            var prior = sealRows.FirstOrDefault(r => r.Kind == HistoryRowKind.Working);
            var count = prior is null ? 0 : WorkingMomentCount(prior.Label);
            sealRows.RemoveAll(r => r.Kind == HistoryRowKind.Working);
            sealRows.Add(new HistoryRow
            {
                RecordId = recordId,
                Time = timestamp,
                Label = count + 1 == 1
                    ? "Working (1 unsealed moment)"
                    : $"Working ({count + 1} unsealed moments)",
                Actor = actor ?? "rhino-user",
                Kind = HistoryRowKind.Working,
            });
            _suppressPreview = true;
            try { BindSealsRows(sealRows); }
            finally { _suppressPreview = false; }
            _status.Text = "New Moment captured locally · Seal names it; sync continues in background.";
        }
    }

    internal static int WorkingMomentCount(string? label)
    {
        if (string.IsNullOrWhiteSpace(label)) return 0;
        var match = System.Text.RegularExpressions.Regex.Match(
            label!,
            @"Working \((\d+) unsealed moment");
        return match.Success && int.TryParse(match.Groups[1].Value, out var count)
            ? count
            : 0;
    }

    private void ReconcileOptimisticMoments(string projectId, HistoryResponse history)
    {
        if (_optimisticMomentIds.Count == 0) return;

        var authoritativeIds = (history.Entries ?? Array.Empty<HistoryEntry>())
            .Select(entry => entry.RecordId)
            .ToHashSet(StringComparer.Ordinal);
        _optimisticMomentIds.RemoveWhere(recordId =>
            authoritativeIds.Contains(recordId)
            || authoritativeIds.Contains(IdRemapStore.ResolveRecord(projectId, recordId)));
    }

    private void OnAutoSeal()
    {
        // Law 4.9: AutoSeal opt-in only. One-click Off when on; Interval must not enable.
        if (AutoSealService.IsEnabled)
        {
            AutoSealService.Disable();
            _status.Text = AutoSealService.StatusLine();
            UpdateAutoSealChrome();
            return;
        }

        var go = new global::Rhino.Input.Custom.GetOption();
        go.SetCommandPrompt($"OOO AutoSeal ({AutoSealService.StatusLine()}) - pick On to start");
        var optOn = go.AddOption("On");
        var optInterval = go.AddOption("Interval");
        var optPrefix = go.AddOption("NamePrefix");
        var optNow = go.AddOption("SealNow");

        while (true)
        {
            var result = go.Get();
            if (result == global::Rhino.Input.GetResult.Cancel)
            {
                _status.Text = AutoSealService.StatusLine();
                UpdateAutoSealChrome();
                return;
            }
            if (result != global::Rhino.Input.GetResult.Option) continue;

            var idx = go.Option().Index;
            if (idx == optNow)
            {
                if (!AutoSealService.TryAutoSealNow(quiet: false, force: true))
                    _status.Text = "AutoSeal now skipped (no tip, already sealed, or not connected).";
                UpdateAutoSealChrome();
                RefreshHistory();
                return;
            }

            if (idx == optOn)
            {
                var cur = AutoSealService.GetSettings();
                var minutes = PromptAutoSealIntervalMinutes(cur.IntervalMinutes);
                if (minutes is null)
                {
                    UpdateAutoSealChrome();
                    return;
                }

                AutoSealService.Enable(minutes.Value, cur.NamePrefix);
                break;
            }

            if (idx == optInterval)
            {
                // Prefs only - does not turn AutoSeal on.
                var cur = AutoSealService.GetSettings();
                var minutes = PromptAutoSealIntervalMinutes(cur.IntervalMinutes);
                if (minutes is null)
                {
                    UpdateAutoSealChrome();
                    return;
                }

                AutoSealService.SetIntervalMinutes(minutes.Value);
                _status.Text =
                    $"Interval saved ({AutoSealService.FormatInterval(minutes.Value)}). "
                    + "AutoSeal is still off - pick On to start.";
                UpdateAutoSealChrome();
                return;
            }

            if (idx == optPrefix)
            {
                var cur = AutoSealService.GetSettings();
                var gs = new global::Rhino.Input.Custom.GetString();
                gs.SetCommandPrompt("AutoSeal name prefix");
                gs.SetDefaultString(cur.NamePrefix);
                gs.AcceptNothing(true);
                var gr = gs.Get();
                if (gr == global::Rhino.Input.GetResult.Cancel)
                {
                    UpdateAutoSealChrome();
                    return;
                }
                var prefix = gr == global::Rhino.Input.GetResult.Nothing
                    ? cur.NamePrefix
                    : (gs.StringResult() ?? "").Trim();
                if (!string.IsNullOrWhiteSpace(prefix))
                    AutoSealService.SetNamePrefix(prefix);
                break;
            }
        }

        _status.Text = AutoSealService.StatusLine();
        UpdateAutoSealChrome();
        RefreshHistory();
    }

    private static int? PromptAutoSealIntervalMinutes(int current)
    {
        var go = new global::Rhino.Input.Custom.GetOption();
        go.SetCommandPrompt($"Interval (current {AutoSealService.FormatInterval(current)})");
        var m5 = go.AddOption("Minutes5");
        var m15 = go.AddOption("Minutes15");
        var m30 = go.AddOption("Minutes30");
        var h1 = go.AddOption("Hour1");
        var h2 = go.AddOption("Hours2");
        var h4 = go.AddOption("Hours4");
        var custom = go.AddOption("CustomMinutes");

        while (true)
        {
            var result = go.Get();
            if (result == global::Rhino.Input.GetResult.Cancel) return null;
            if (result != global::Rhino.Input.GetResult.Option) continue;
            var idx = go.Option().Index;
            if (idx == m5) return 5;
            if (idx == m15) return 15;
            if (idx == m30) return 30;
            if (idx == h1) return 60;
            if (idx == h2) return 120;
            if (idx == h4) return 240;
            if (idx == custom)
            {
                var gi = new global::Rhino.Input.Custom.GetInteger();
                gi.SetCommandPrompt("Minutes between auto-seals (1-10080)");
                gi.SetDefaultInteger(current);
                gi.SetLowerLimit(1, true);
                gi.SetUpperLimit(10080, true);
                var r = gi.Get();
                if (r == global::Rhino.Input.GetResult.Cancel) return null;
                if (r != global::Rhino.Input.GetResult.Number) return current;
                return AutoSealService.ClampMinutes(gi.Number());
            }
        }
    }

    private void UpdateAutoSealChrome()
    {
        _autoSeal.Text = AutoSealService.IsEnabled ? "* AutoSeal" : "AutoSeal";
        _autoSeal.ToolTip =
            AutoSealService.StatusLine()
            + (AutoSealService.IsEnabled
                ? " - Click to turn Off."
                : " - Click, then On to start (Interval alone does not enable).")
            + " OooAutoSeal.";
    }

    private void OnCompareToggle()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        var session = DocumentSession.ForDocument(_docSerial);
        if (session.CompareActive)
            EndCompareInternal(doc, session, restoreWorking: true);
        else
            BeginCompareInternal(doc, session);
    }

    private void OnCompareBackToWorking()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (!session.CompareActive || string.IsNullOrEmpty(session.CompareWorkingRecordId))
        {
            _status.Text = "Compare is off: nothing to return to.";
            return;
        }

        ApplyLand(
            session.CompareWorkingRecordId!,
            session.CompareWorkingLabel ?? "Working",
            force: true,
            previewOnly: true);
        session.CompareLookingRecordId = session.CompareWorkingRecordId;
        session.CompareLookingLabel = session.CompareWorkingLabel;
        UpdateCompareChrome(session);
        _status.Text =
            $"Looking = Working · {session.CompareWorkingLabel ?? "tip"} (read-only view matches tip).";
    }

    internal void BeginCompareFromHost()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        BeginCompareInternal(doc, DocumentSession.ForDocument(_docSerial));
    }

    internal void EndCompareFromHost(bool restoreWorking)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;
        EndCompareInternal(doc, DocumentSession.ForDocument(_docSerial), restoreWorking);
    }

    private void OnLookSealChanged()
    {
        if (_suppressLookSeal) return;
        if (_lookSeal.SelectedKey is not string key || key.Length == 0) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        if (key == "_")
        {
            _sealFocusTipId = null;
            _historyTab = HistoryTabKind.Seals;
            UpdateHistoryTabChrome();
            RefreshHistory();
        _status.Text = "Seals";
            return;
        }

        if (!OooRhinoFeature.LandEnabled)
        {
            _status.Text = "Land is off for this host model - Seal browse needs Echo Capture / Land.";
            return;
        }

        _historyTab = HistoryTabKind.Seals;
        _sealFocusTipId = null;
        UpdateHistoryTabChrome();
        var label = LookingLabelFor(session, key, null);
        _pendingSelectSealId = key;

        if (session.CompareActive)
        {
            session.CompareLookingRecordId = key;
            session.CompareLookingLabel = label;
            // Compare Looking is explicit travel — may cold Land Looking layer.
            TravelToRecord(key, label, previewOnly: true, cacheOnly: false);
            _pendingSelectSealId = null;
            UpdateCompareChrome(session);
            _status.Text =
                $"Looking: {label} · Working tip held: {session.CompareWorkingLabel ?? "tip"}";
            return;
        }

        // HARD LOCK: Look Seal outside Compare is scrub — cache/warm only, never cold Land.
        TravelToRecord(key, label, previewOnly: true, cacheOnly: true);
        _pendingSelectSealId = null;
        _status.Text = $"{label} · hover to preview (~0s warm) · click to travel";
    }

    private static string LookingLabelFor(DocumentSession session, string recordId, string? fallback)
    {
        if (!string.IsNullOrEmpty(session.ProjectId))
        {
            var seal = SealStore.NameFor(session.ProjectId!, recordId);
            if (!string.IsNullOrEmpty(seal))
                return $"Seal \"{seal}\"";
        }

        if (session.IsKnifedChild
            && !string.IsNullOrEmpty(session.KnifeFromRecordId)
            && string.Equals(recordId, session.KnifeFromRecordId, StringComparison.Ordinal))
            return $"parent tip ({BranchService.ShortRecordId(recordId)})";

        if (!string.IsNullOrWhiteSpace(fallback))
            return fallback!.Trim();

        return BranchService.ShortRecordId(recordId);
    }

    private void PopulateLookSeals(DocumentSession session)
    {
        _suppressLookSeal = true;
        try
        {
            _lookSeal.Items.Clear();
            // Look Seal only while Compare is on (demoted from default Seal travel chrome).
            if (!OooRhinoFeature.LandEnabled
                || string.IsNullOrEmpty(session.ProjectId)
                || !session.CompareActive)
            {
                _lookSeal.Visible = false;
                _lookSealLabel.Visible = false;
                return;
            }

            var seals = EchoSheetScope.SealsForActiveSheet(session);
            var showKnifeParent = session.IsKnifedChild && !string.IsNullOrEmpty(session.KnifeFromRecordId);
            if (seals.Count == 0 && !showKnifeParent)
            {
                _lookSeal.Visible = false;
                _lookSealLabel.Visible = false;
                return;
            }

            _lookSeal.Visible = true;
            _lookSealLabel.Visible = true;
            _lookSealLabel.Text = "Look Seal:";
            _lookSeal.Items.Add(new ListItem
            {
                Key = "_",
                Text = "(pick Seal / version)",
            });

            foreach (var seal in seals)
            {
                _lookSeal.Items.Add(new ListItem
                {
                    Key = seal.RecordId,
                    Text = $"◆ {seal.Name}",
                });
            }

            if (session.IsKnifedChild && !string.IsNullOrEmpty(session.KnifeFromRecordId))
            {
                var cut = session.KnifeFromRecordId!;
                var hasCut = _lookSeal.Items.OfType<ListItem>()
                    .Any(i => string.Equals(i.Key, cut, StringComparison.Ordinal));
                if (!hasCut)
                {
                    _lookSeal.Items.Add(new ListItem
                    {
                        Key = cut,
                        Text = $"parent tip ({BranchService.ShortRecordId(cut)})",
                    });
                }
            }

            // Phase C multi-look: Trace pages with a record source are Looking targets too.
            if (OooRhinoFeature.TraceEnabled && session.TraceLastStack is { } pad)
            {
                foreach (var page in pad.Pages)
                {
                    var recordId = page.Source?.RecordId;
                    if (string.IsNullOrEmpty(recordId)) continue;
                    if (_lookSeal.Items.OfType<ListItem>()
                        .Any(i => string.Equals(i.Key, recordId, StringComparison.Ordinal)))
                        continue;
                    _lookSeal.Items.Add(new ListItem
                    {
                        Key = recordId,
                        Text = $"Trace page {page.Index + 1}: {page.Label}",
                    });
                }
            }

            SyncLookSealSelection(session);
        }
        finally
        {
            _suppressLookSeal = false;
        }
    }

    private void SyncLookSealSelection(DocumentSession session)
    {
        _suppressLookSeal = true;
        try
        {
            var looking = session.CompareLookingRecordId;
            if (!string.IsNullOrEmpty(looking)
                && _lookSeal.Items.OfType<ListItem>()
                    .Any(i => string.Equals(i.Key, looking, StringComparison.Ordinal)))
                _lookSeal.SelectedKey = looking;
            else
                _lookSeal.SelectedKey = "_";
        }
        finally
        {
            _suppressLookSeal = false;
        }
    }

    private void OnCompareLookParentTip()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (!session.CompareActive)
        {
            _status.Text = "Turn Compare on first.";
            return;
        }

        if (!session.IsKnifedChild || string.IsNullOrEmpty(session.KnifeFromRecordId))
        {
            _status.Text = "No parent tip soft link on this sheet.";
            return;
        }

        var parentTip = session.KnifeFromRecordId!;
        var parentLabel = $"parent tip ({BranchService.ShortRecordId(parentTip)})";
        session.CompareLookingRecordId = parentTip;
        session.CompareLookingLabel = parentLabel;
        ApplyLand(parentTip, parentLabel, force: true, previewOnly: true);
        UpdateCompareChrome(session);
        _status.Text = $"Looking: {parentLabel} · Working tip held (knife). Other Rhino window = dual view.";
    }

    private void BeginCompareInternal(RhinoDoc doc, DocumentSession session)
    {
        if (!OooRhinoFeature.LandEnabled)
        {
            _status.Text = "Compare needs Land (timeline travel).";
            return;
        }

        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        var workingId = session.TimelineHead
                        ?? session.LandedRecordId
                        ?? session.ViewingRecordId;
        if (string.IsNullOrEmpty(workingId))
        {
            _status.Text = "No Working tip yet: model a bit, then Compare.";
            return;
        }

        session.CompareActive = true;
        session.CompareWorkingRecordId = workingId;
        session.CompareWorkingLabel = session.IsKnifedChild
            ? (session.LandedRecordLabel ?? "knife tip")
            : (session.LandedRecordLabel
               ?? (string.Equals(workingId, session.TimelineHead, StringComparison.Ordinal)
                   ? "latest tip"
                   : workingId));

        // Knifed child dual Compare: Looking = parent tip at cut; Working = knife tip.
        // The other Rhino window (parent sheet) is the second viewport.
        if (session.IsKnifedChild && !string.IsNullOrEmpty(session.KnifeFromRecordId))
        {
            var parentTip = session.KnifeFromRecordId!;
            session.CompareLookingRecordId = parentTip;
            session.CompareLookingLabel = $"parent tip ({BranchService.ShortRecordId(parentTip)})";
            ApplyLand(parentTip, session.CompareLookingLabel, force: true, previewOnly: true);
            UpdateCompareChrome(session);
            UpdateKnifeChrome(session);
            EsiPlatformClient.EmitFireAndForget("echo.compare.on", new Dictionary<string, object>
            {
                ["mode"] = "knife_dual",
            });
            _status.Text =
                $"Compare on (knifed sheet). Looking: parent tip · Working: {session.CompareWorkingLabel}. "
                + "Or pick Look Seal / click any History version. Zip when ready.";
            return;
        }

        session.CompareLookingRecordId = workingId;
        session.CompareLookingLabel = session.CompareWorkingLabel;

        ApplyLand(workingId!, session.CompareWorkingLabel!, force: true, previewOnly: true);
        UpdateCompareChrome(session);
        UpdateKnifeChrome(session);
        EsiPlatformClient.EmitFireAndForget("echo.compare.on");
        _status.Text =
            $"Compare on. Working tip held: {session.CompareWorkingLabel}. "
            + "Click any History row or pick Look Seal to Look (Seals and versions).";
    }

    private void EndCompareInternal(RhinoDoc doc, DocumentSession session, bool restoreWorking)
    {
        var workingId = session.CompareWorkingRecordId;
        var workingLabel = session.CompareWorkingLabel ?? "Working";
        session.CompareActive = false;
        session.CompareLookingRecordId = null;
        session.CompareLookingLabel = null;
        session.CompareWorkingRecordId = null;
        session.CompareWorkingLabel = null;
        UpdateCompareChrome(session);

        if (restoreWorking && !string.IsNullOrEmpty(workingId) && OooRhinoFeature.LandEnabled)
        {
            ApplyLand(workingId!, workingLabel, force: true, previewOnly: false);
        }

        EsiPlatformClient.EmitFireAndForget("echo.compare.off");
        _status.Text = "Compare off. Viewport is Working.";
        UpdateKnifeChrome(session);
        RefreshHistory();
    }

    private void UpdateCompareChrome(DocumentSession session)
    {
        _compare.Text = session.CompareActive ? "Close compare" : "Compare";
        _compareWorking.Visible = session.CompareActive;
        _compareLookParent.Visible = session.CompareActive && session.IsKnifedChild
            && !string.IsNullOrEmpty(session.KnifeFromRecordId);
        _compareRoles.Visible = session.CompareActive;
        // Seal picker stays available with or without Compare (Law 3.6).
        // When Compare is on, open More so Look Seal / Back to Working are reachable.
        if (session.CompareActive && !_moreOpen)
        {
            _moreOpen = true;
            ApplyCalmDisclosure();
        }
        PopulateLookSeals(session);
        if (!session.CompareActive)
        {
            _compareRoles.Text = "";
            return;
        }

        var looking = session.CompareLookingLabel ?? "(none)";
        var working = session.CompareWorkingLabel ?? "(none)";
        var same = string.Equals(
            session.CompareLookingRecordId,
            session.CompareWorkingRecordId,
            StringComparison.Ordinal);
        if (session.IsKnifedChild)
        {
            _compareRoles.Text = same
                ? $"Looking = Working: {looking}"
                : $"Looking: {looking}  ·  Working (knife): {working}";
        }
        else
        {
            _compareRoles.Text = same
                ? $"Looking: {looking}  ·  Working: {working}  (same tip)"
                : $"Looking: {looking}  ·  Working: {working}  (any Seal / version vs tip)";
        }
        if (session.TraceActive && session.TraceGhosts.Count > 0)
            _compareRoles.Text += "  ·  Trace pad stays on the desk (dim)";
        _status.Text = same
            ? $"Compare · Looking = Working: {looking}"
            : $"Compare · Looking: {looking}  ·  Working tip held: {working}";
    }

    private void UpdateKnifeChrome(DocumentSession session)
    {
        if (!session.IsKnifedChild)
        {
            _knifeLink.Visible = false;
            _knifeLink.Text = "";
            _zip.Text = "Zip";
            _zip.Visible = false;
            return;
        }

        var parentName = string.IsNullOrWhiteSpace(session.KnifeFromHostPath)
            ? "parent sheet"
            : System.IO.Path.GetFileName(session.KnifeFromHostPath);
        var cut = string.IsNullOrEmpty(session.KnifeFromRecordId)
            ? ""
            : $" · cut {BranchService.ShortRecordId(session.KnifeFromRecordId)}";
        _knifeLink.Visible = true;
        _knifeLink.Text =
            $"Knife soft link · from {parentName}{cut}. "
            + "Zip · update drawing to last Seal.";
        _zip.Text = "Zip · update drawing";
        _zip.Visible = true;
        // Knifed: Zip is primary — auto-open Explore so Zip is one click away.
        if (!_exploreOpen && OooRhinoFeature.EchoBranchEnabled)
        {
            _optionsOpen = true;
            _exploreOpen = true;
            ApplyCalmDisclosure();
        }
    }

    private static string? StripHistoryPrefixes(string? label)
    {
        if (string.IsNullOrWhiteSpace(label)) return null;
        var s = label.Trim();
        foreach (var prefix in new[] { "[saved] ", "[fork] ", "[branch start] ", "[seal] " })
        {
            if (s.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                s = s.Substring(prefix.Length).Trim();
        }
        // "Name · rest" from seal formatting
        var sep = s.IndexOf(" · ", StringComparison.Ordinal);
        if (sep > 0 && s.StartsWith("◆", StringComparison.Ordinal))
            return s.Substring(1, sep - 1).Trim();
        return s;
    }

    private void LandSelected(bool force)

    {

        if (!OooRhinoFeature.LandEnabled) return;



        if (SelectedHistoryRow() is not HistoryRow row)

        {

            _status.Text = "Select a row, then Land to travel.";

            return;

        }



        // Land button: Working must become this moment (exact rebuild), even if an overlay shows it.
        TravelToRecord(row.RecordId, row.Label, previewOnly: false, cacheOnly: false, explicitLand: true);
        var session = DocumentSession.ForDocument(_docSerial);
        if (session.WorkingIs(row.RecordId))
            _status.Text = $"Landed: {row.Label} is now your Working geometry.";

    }



    private void LandAtSavedSync()
    {
        if (!OooRhinoFeature.LandEnabled) return;

        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        var result = LandService.ReturnToSavedSync(doc, session, plugin.Client);
        if (!result.Ok)
        {
            _status.Text = $"Return to saved failed: {result.Error}";
            return;
        }

        if (!string.IsNullOrEmpty(session.SyncedRecordId))
        {
            _suppressPreview = true;
            HighlightRow(session.SyncedRecordId);
            _suppressPreview = false;
        }

        _status.Text = FormatLandStatus("Saved file", result, session.SyncedRecordId ?? result.RecordId);
    }

    private void LandAtHead()

    {

        if (!OooRhinoFeature.LandEnabled) return;



        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);

        if (doc is null) return;



        var plugin = OooRhinoPlugin.Instance;

        if (plugin.Client is null) return;



        var session = DocumentSession.ForDocument(_docSerial);

        var result = LandService.ReturnToLatest(doc, session, plugin.Client);

        if (!result.Ok)

        {

            _status.Text = $"Return to latest failed: {result.Error}";

            return;

        }



        var head = session.TimelineHead;

        if (!string.IsNullOrEmpty(head))

        {

            _suppressPreview = true;

            HighlightRow(head);

            _suppressPreview = false;

        }



        _status.Text = FormatLandStatus("Latest", result, head ?? result.RecordId);

    }



    /// <summary>Friendly name for a timeline id: tl_main → "main", a branch → "branch · &lt;short&gt; (from …)".</summary>
    private static string BranchLabel(string projectId, string timelineId) =>
        BranchService.DisplayLabel(projectId, timelineId);

    private void PopulateBranches(OooHttpClient client, DocumentSession session)
    {
        try
        {
            var project = client.GetProjectAsync(session.ProjectId!).GetAwaiter().GetResult();
            var tipHeadById = project.Timelines
                .Where(t => !string.IsNullOrEmpty(t.Id))
                .ToDictionary(t => t.Id, t => t.Head ?? "", StringComparer.Ordinal);
            var ids = tipHeadById.Keys.ToList();
            if (ids.Count == 0) ids.Add(TimelineFamily.RootTimelineId);
            // Solo: hide ADR-006 auto forks so surprise concurrent_* never appears as a branch.
            // Mist live may still see/reconcile them.
            if (!OfflineRecordSubmit.ShouldAcceptConcurrentFork(session))
            {
                ids.RemoveAll(OfflineRecordSubmit.IsAutoConcurrentTimeline);
                OfflineRecordSubmit.ReturnSoloToWriteTimeline(session, "branch_list");
            }

            // NewSheet = main Working under the vault. Never surface other sheets' knife/explore
            // timelines as if this canvas forked (vault holds many sheets; branch ≠ sheet).
            var newSheetScoped = session.IsNewSheetBind
                || EchoSheetScope.IsUnsavedSheetId(session.EchoSheetId);
            if (newSheetScoped)
            {
                if (!TimelineFamily.IsRoot(session.TimelineId)
                    && OfflineRecordSubmit.IsAutoConcurrentTimeline(session.TimelineId))
                {
                    session.TimelineId = TimelineFamily.RootTimelineId;
                }

                var scoped = new List<string> { TimelineFamily.RootTimelineId };
                if (!string.IsNullOrWhiteSpace(session.TimelineId)
                    && !TimelineFamily.IsRoot(session.TimelineId)
                    && !OfflineRecordSubmit.IsAutoConcurrentTimeline(session.TimelineId))
                {
                    // Explicit New explore / Knife on THIS NewSheet canvas only.
                    scoped.Add(session.TimelineId);
                }

                ids = scoped;
            }
            else
            {
                if (!ids.Contains(session.TimelineId)) ids.Add(session.TimelineId);

                foreach (var entry in BranchRegistry.ForProject(session.ProjectId!))
                {
                    if (!ids.Contains(entry.TimelineId))
                        ids.Add(entry.TimelineId);
                }
            }

            if (!OfflineRecordSubmit.ShouldAcceptConcurrentFork(session))
                ids.RemoveAll(OfflineRecordSubmit.IsAutoConcurrentTimeline);

            var tipActorById = LoadTipActors(client, session.ProjectId!, tipHeadById, session.Actor);
            foreach (var id in ids)
            {
                if (!CollabBranch.IsPersonalTimeline(id)) continue;
                if (BranchRegistry.TryGet(session.ProjectId!, id) is not null) continue;
                tipActorById.TryGetValue(id, out var actor);
                var head = tipHeadById.TryGetValue(id, out var h) ? h : session.TimelineHead ?? "genesis";
                BranchRegistry.Register(
                    session.ProjectId!,
                    id,
                    TimelineFamily.RootTimelineId,
                    string.IsNullOrWhiteSpace(head) ? "genesis" : head,
                    "collaborator",
                    CollabBranch.PersonalBranchName(CollabBranch.SanitizeHandle(actor)),
                    creationMode: "collab");
            }

            var tree = TimelineFamily.OrderedTree(session.ProjectId!, ids);

            _suppressBranch = true;
            _branch.Items.Clear();
            foreach (var (id, depth) in tree)
            {
                var indent = depth > 0 ? new string(' ', Math.Min(depth * 2, 8)) + "└ " : "";
                var label = BranchLabel(session.ProjectId!, id);
                var gen = TimelineFamily.GenerationLabel(session.ProjectId!, id);
                var actorSuffix = tipActorById.TryGetValue(id, out var actor) && actor.Length > 0
                    ? $" · {actor}"
                    : "";
                _branch.Items.Add(new ListItem
                {
                    Key = id,
                    Text = $"{indent}{label}{actorSuffix}" + (depth > 0 ? $" [{gen}]" : ""),
                });
            }

            _branch.SelectedKey = session.TimelineId;
            _branchSectionAvailable = tree.Count > 1;
            _branch.Visible = tree.Count > 1;
            _renameBranch.Visible = tree.Count > 1;
            _renameBranch.Enabled = !TimelineFamily.IsRoot(session.TimelineId);
            _mergeBranch.Visible = tree.Count > 1;
            _mergeBranch.Enabled = !TimelineFamily.IsRoot(session.TimelineId)
                                   && !BranchRegistry.IsMerged(session.ProjectId!, session.TimelineId);
            _peekTip.Visible = tree.Count > 1;
            _peekTip.Enabled = tree.Count > 0;
            _promoteMain.Visible = tree.Count > 1;
            UpdatePromoteEnabled(session);
            ApplyCalmDisclosure();
            if (OooRhinoFeature.EchoBranchEnabled)
            {
                _newExplore.Enabled = !string.IsNullOrEmpty(session.ProjectId)
                                      && TimelineFamily.IsRoot(session.TimelineId);
                _returnToMain.Enabled = !TimelineFamily.IsRoot(session.TimelineId);
                _zip.Enabled = !TimelineFamily.IsRoot(session.TimelineId)
                               && !BranchRegistry.IsMerged(session.ProjectId!, session.TimelineId);
            }
            _suppressBranch = false;
        }
        catch
        {
            _suppressBranch = false;
        }
    }

    private static readonly Dictionary<string, (DateTime Utc, Dictionary<string, string> Actors)> TipActorCache
        = new(StringComparer.Ordinal);
    private static readonly TimeSpan TipActorCacheTtl = TimeSpan.FromSeconds(45);

    private static Dictionary<string, string> LoadTipActors(
        OooHttpClient client,
        string projectId,
        Dictionary<string, string> tipHeadById,
        string localActor)
    {
        _ = localActor;
        // One GetHistory per timeline used to run on every History refresh (every Extrude).
        // Cache tip actors; branch dropdown still works without them.
        if (TipActorCache.TryGetValue(projectId, out var cached)
            && DateTime.UtcNow - cached.Utc < TipActorCacheTtl)
            return cached.Actors;

        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var pair in tipHeadById)
        {
            var timelineId = pair.Key;
            var head = pair.Value;
            if (string.IsNullOrEmpty(head)) continue;
            try
            {
                var history = client.GetHistoryAsync(projectId, timelineId).GetAwaiter().GetResult();
                var tip = history.Entries?
                    .LastOrDefault(e => string.Equals(e.RecordId, head, StringComparison.Ordinal))
                    ?? history.Entries?.LastOrDefault();
                var actor = (tip?.Actor ?? "").Trim();
                if (actor.Length == 0) continue;
                result[timelineId] = actor;
            }
            catch
            {
                // Tip actor is best-effort; branch list still works without it.
            }
        }

        TipActorCache[projectId] = (DateTime.UtcNow, result);
        return result;
    }

    private void UpdatePromoteEnabled(DocumentSession session)
    {
        var canPromote = !TimelineFamily.IsRoot(session.TimelineId)
                         && !BranchRegistry.IsMerged(session.ProjectId!, session.TimelineId)
                         && MistVaultRoles.CanSetMain(session.ProjectId);
        _promoteMain.Enabled = canPromote;
        _promoteMain.ToolTip = MistVaultRoles.CanSetMain(session.ProjectId)
            ? "Fold this branch onto main (owner/maintainer)."
            : "Only vault owner or maintainer can promote to main.";
    }

    private void OnBranchChanged()
    {
        if (_suppressBranch) return;
        if (_branch.SelectedKey is not { Length: > 0 } tl) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.Equals(tl, session.TimelineId, StringComparison.Ordinal)) return;

        var writeTimeline = session.TimelineId;
        // Looking at another line is Here overlay. Land is the only geometry rewrite.
        OnPeekBranchTip();
        _suppressBranch = true;
        try
        {
            _branch.SelectedKey = writeTimeline;
        }
        finally
        {
            _suppressBranch = false;
        }
        if (!string.IsNullOrWhiteSpace(session.ProjectId))
        {
            _status.Text =
                $"Looking at {BranchLabel(session.ProjectId!, tl)}. Working is unchanged. Land to make it Working.";
        }
        _renameBranch.Enabled = !TimelineFamily.IsRoot(writeTimeline);
        _mergeBranch.Enabled = !TimelineFamily.IsRoot(writeTimeline)
                               && !BranchRegistry.IsMerged(session.ProjectId!, writeTimeline);
        UpdatePromoteEnabled(session);
    }

    private void OnPeekBranchTip()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        if (_branch.SelectedKey is not { Length: > 0 } peekTimeline)
        {
            _status.Text = "Select a branch to peek.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        string? head;
        try
        {
            var project = plugin.Client.GetProjectAsync(session.ProjectId).GetAwaiter().GetResult();
            head = project.Timelines
                .FirstOrDefault(t => string.Equals(t.Id, peekTimeline, StringComparison.Ordinal))
                ?.Head;
            if (string.IsNullOrEmpty(head))
            {
                var history = plugin.Client.GetHistoryAsync(session.ProjectId, peekTimeline)
                    .GetAwaiter().GetResult();
                head = history.TimelineHead;
                if (string.IsNullOrEmpty(head) && history.Entries is { Length: > 0 } entries)
                    head = entries[entries.Length - 1].RecordId;
            }
        }
        catch (Exception ex)
        {
            _status.Text = $"Peek failed: {ex.Message}";
            return;
        }

        if (string.IsNullOrEmpty(head))
        {
            _status.Text = $"No tip on {BranchLabel(session.ProjectId!, peekTimeline)} yet.";
            return;
        }

        var writeTimeline = session.TimelineId;
        try
        {
            // Temporarily resolve Land against the peeked branch; restore write timeline after.
            session.TimelineId = peekTimeline;
            ApplyLand(head, $"peek · {BranchLabel(session.ProjectId!, peekTimeline)}", force: true, previewOnly: true);
            _status.Text =
                $"Peeking {BranchLabel(session.ProjectId!, peekTimeline)} tip (write still on {BranchLabel(session.ProjectId!, writeTimeline)})";
        }
        finally
        {
            session.TimelineId = writeTimeline;
            UpdatePromoteEnabled(session);
        }
    }

    private void OnPromoteToMain()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (!MistVaultRoles.CanSetMain(session.ProjectId))
        {
            _status.Text = "Only vault owner or maintainer can promote to main.";
            return;
        }

        if (MistCollabService.HasOpenLive(session))
        {
            _status.Text =
                "Live session is open. Leave live (or checkpoint first), then Promote to main. Marriage folds durable history, not the ephemeral canvas.";
            return;
        }

        if (TimelineFamily.IsRoot(session.TimelineId))
        {
            _status.Text = "Already on main — switch to a child branch first.";
            return;
        }

        var result = MergeBackService.TryMergeBack(
            doc,
            session,
            plugin.Client,
            TimelineFamily.RootTimelineId,
            interactive: false);
        _status.Text = result.Ok
            ? $"Promoted to main - {result.MomentsFolded} moment(s)"
            : $"Promote failed: {result.Error}";
        if (result.Ok)
            RefreshHistory();
    }

    private void OnMergeBranch()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (TimelineFamily.IsRoot(session.TimelineId))
        {
            _status.Text =
                "Zip only works from a child explore or knifed sheet (not main). "
                + "Use New explore / Knife, then Zip on that sheet. Return to main leaves branch work unmerged.";
            return;
        }

        var wasKnife = session.IsKnifedChild;
        var result = MergeBackService.TryMergeIntoParent(doc, session, plugin.Client);
        _status.Text = result.Ok
            ? (wasKnife
                ? $"Zipped knife into {BranchLabel(session.ProjectId!, result.ParentTimeline ?? TimelineFamily.RootTimelineId)} - {result.MomentsFolded} moment(s). Soft link cleared."
                : $"Married into {BranchLabel(session.ProjectId!, result.ParentTimeline ?? TimelineFamily.RootTimelineId)} - {result.MomentsFolded} moment(s)")
            : $"Zip failed: {result.Error}";
        if (result.Ok)
            RefreshHistory();
    }

    private void OnMistPresence()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.HeartbeatPresence(
            plugin.Client,
            session,
            doc,
            tipHead: session.TimelineHead,
            tipLabel: session.LandedRecordLabel);
    }

    private void OnMistLiveStart()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.StartLiveMutator(plugin.Client, session, doc);
    }

    private void OnMistLiveJoin()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        // Auto-discover open canvas on vault (ambient shared canvas).
        _status.Text = MistCollabService.JoinOpenDocument(plugin.Client, session, doc, preferMutator: true);
        MistComposition.PullComposition(plugin.Client, session);
    }

    private void OnMistLinkPart()
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        var gs = new global::Rhino.Input.Custom.GetString();
        gs.SetCommandPrompt("Linked part document id (e.g. building-1)");
        gs.AcceptNothing(false);
        if (gs.Get() != global::Rhino.Input.GetResult.String)
        {
            _status.Text = "Link part cancelled.";
            return;
        }
        var partId = (gs.StringResult() ?? "").Trim();
        _status.Text = MistComposition.LinkPart(plugin.Client, session, RhinoDoc.FromRuntimeSerialNumber(_docSerial), partId, label: null);
    }

    private void OnMistEditPart()
    {
        var session = DocumentSession.ForDocument(_docSerial);
        var gs = new global::Rhino.Input.Custom.GetString();
        gs.SetCommandPrompt("Edit document id (blank = shell)");
        gs.AcceptNothing(true);
        if (gs.Get() == global::Rhino.Input.GetResult.Cancel)
        {
            _status.Text = "Edit part cancelled.";
            return;
        }
        var id = (gs.StringResult() ?? "").Trim();
        _status.Text = MistComposition.SetActivePart(session, string.IsNullOrEmpty(id) ? null : id);
    }

    private void OnMistLivePoll()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.PollLiveOps(plugin.Client, session, doc);
    }

    private void OnMistLivePublish()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.PublishSpatialTip(plugin.Client, session, doc);
    }

    private void OnMistLiveClaim()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.ClaimMutatorSeat(plugin.Client, session, doc);
    }

    private void OnMistCheckpoint()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var plugin = OooRhinoPlugin.Instance;
        if (doc is null || plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.Checkpoint(plugin.Client, session, doc);
        RefreshHistory();
    }

    private void OnMistLiveLeave()
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        _status.Text = MistCollabService.LeaveLive(plugin.Client, session, endSession: false);
    }

    private void OnMistLiveEnd()
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }
        var session = DocumentSession.ForDocument(_docSerial);
        if (!MistVaultRoles.CanSetMain(session.ProjectId))
        {
            _status.Text = "Only owner/maintainer can end live for everyone. Use Leave live.";
            return;
        }
        _status.Text = MistCollabService.LeaveLive(plugin.Client, session, endSession: true);
    }

    private void OnReturnToMain()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        var result = ExploreService.ReturnToMain(doc, session, plugin.Client);
        _status.Text = result.Ok
            ? "Returned to main latest. Explore branch left on Core (not merged). Zip from the child sheet to marry work back."
            : $"Return to main failed: {result.Error}";
        if (result.Ok)
            RefreshHistory();
    }

    private void OnNewExplore()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        var result = ExploreService.CreateFromCurrent(doc, session, plugin.Client, interactiveName: true);
        _status.Text = result.Ok
            ? $"Explore \"{result.DisplayName}\" - edit here. Zip or Merge ↑ marries back; Return to main does not merge."
            : $"New explore failed: {result.Error}";
        if (result.Ok)
            RefreshHistory();
    }

    private bool TraceReady(out OooHttpClient client, out DocumentSession session)
    {
        client = null!;
        session = DocumentSession.ForDocument(_docSerial);
        if (!TraceService.EnsureEnabled(out var gate))
        {
            _status.Text = gate;
            return false;
        }
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null || string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return false;
        }
        client = plugin.Client;
        return true;
    }

    private void OnTracePad()
    {
        if (!TraceReady(out var client, out var session)) return;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var stack = TraceService.EnsureStarterPad(client, session, doc, out var error);
        if (stack == null)
        {
            _status.Text = $"Trace: {error}";
            return;
        }
        UpdateTraceChrome(session, stack);
        _status.Text = "Trace pad ready. Push adds a page; Flip turns pages; Carry bakes dim geometry into Working.";
    }

    private void OnTracePush()
    {
        if (!TraceReady(out var client, out var session)) return;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);

        string? label = null;
        if (SelectedHistoryRow() is HistoryRow row)
        {
            // Selected History row becomes the page source (moment underlay).
            var stackFromRow = TraceService.Push(
                client,
                session,
                doc,
                StripHistoryPrefixes(row.Label) ?? "Moment",
                new TraceLookingSourceDto
                {
                    Kind = "record",
                    SheetId = TraceService.WorkingSheetId(session),
                    RecordId = row.RecordId,
                },
                out var rowError);
            if (stackFromRow == null)
            {
                _status.Text = $"Trace push: {rowError}";
                return;
            }
            UpdateTraceChrome(session, stackFromRow);
            _status.Text = $"Trace: pushed page from {StripHistoryPrefixes(row.Label) ?? row.RecordId}.";
            return;
        }

        var stack = TraceService.Push(
            client, session, doc, label, new TraceLookingSourceDto { Kind = "blank" }, out var error);
        if (stack == null)
        {
            _status.Text = $"Trace push: {error}";
            return;
        }
        UpdateTraceChrome(session, stack);
        _status.Text = "Trace: new blank page on top; pages below are dim.";
    }

    private void OnTraceFlip(int delta)
    {
        if (!TraceReady(out var client, out var session)) return;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);

        var stack = TraceService.Flip(client, session, doc, delta, out var error);
        if (stack == null)
        {
            _status.Text = $"Trace flip: {error}";
            return;
        }
        UpdateTraceChrome(session, stack);
        _status.Text = delta < 0
            ? "Trace: flipped to the older page (dim side)."
            : "Trace: flipped to the newer page.";
    }

    private void OnTraceCarry()
    {
        if (!TraceReady(out var client, out var session)) return;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var stack = TraceService.CarryForward(client, session, doc, null, out var error);
        if (stack == null)
        {
            _status.Text = $"Trace carry: {error}";
            return;
        }
        UpdateTraceChrome(session, stack);
        _status.Text = "Trace: carried the dim page into Working (pool refs baked).";
        RefreshHistory();
    }

    private void UpdateTraceChrome(DocumentSession session, TraceStackDto? stack)
    {
        stack ??= session.TraceLastStack;
        var enabled = OooRhinoFeature.TraceEnabled;
        _traceRow.Visible = enabled;
        if (!enabled)
        {
            _traceStatus.Visible = false;
            return;
        }

        var pageCount = stack?.Pages.Length ?? session.TracePageCount;
        var focus = stack?.FocusIndex ?? session.TraceFocusIndex;
        if (!session.TraceActive || pageCount == 0)
        {
            _traceStatus.Visible = true;
            _traceStatus.Text = "Trace: no pad yet. Trace pad seeds an underlay + Working page.";
            _traceCarry.Enabled = false;
            _traceFlipOlder.Enabled = false;
            _traceFlipNewer.Enabled = false;
            return;
        }

        _traceStatus.Visible = true;
        var dimBelow = focus;
        var carried = stack?.Pages.Count(p => p.CarriedForward) ?? 0;
        _traceStatus.Text =
            $"Trace pad: page {focus + 1} of {pageCount} in focus"
            + (dimBelow > 0 ? $" · {dimBelow} dim below" : "")
            + (carried > 0 ? $" · {carried} carried" : "");
        _traceFlipOlder.Enabled = focus > 0;
        _traceFlipNewer.Enabled = focus < pageCount - 1;
        _traceCarry.Enabled = focus > 0;
    }

    private void OnRenameBranch()
    {
        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        if (TimelineFamily.IsRoot(session.TimelineId))
        {
            _status.Text = "Main timeline cannot be renamed — switch to a branch first.";
            return;
        }

        if (!BranchService.TryRenameActiveBranch(session, interactive: true))
            return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is not null)
            PopulateBranches(plugin.Client, session);
        RefreshHistory();
        _status.Text = $"Branch renamed — {BranchLabel(session.ProjectId, session.TimelineId)}";
    }

    private void OnKnife()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            _status.Text = "Connect first.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        string? cutId = null;
        if (SelectedHistoryRow() is HistoryRow row)
            cutId = row.RecordId;
        cutId ??= session.ViewingRecordId ?? session.LandedRecordId ?? session.TimelineHead;
        if (string.IsNullOrEmpty(cutId))
        {
            _status.Text = "Select a History row or wait for a tip, then Knife.";
            return;
        }

        _status.Text = string.IsNullOrWhiteSpace(doc.Path)
            ? "Knife: save this sheet, then cutting…"
            : "Knife: writing child sheet and opening new Rhino…";
        var result = KnifeService.KnifeAtTip(doc, session, plugin.Client, cutId);
        _status.Text = result.Ok
            ? $"Knifed → {result.ChildPath}. Dual Compare: this window stays Working; child Compare Looks at parent tip. Zip from the knifed child when ready."
            : $"Knife failed: {result.Error}";
        if (result.Ok)
            UpdateKnifeChrome(session);
    }

    private void ForkSelected()
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return;

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        if (!EsiPlatformClient.IsConfigured || string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken))
        {
            _status.Text = "Esi sign-in required - open Doud, then try Fork again.";
            return;
        }

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            try
            {
                var link = EsiPlatformClient.LinkVaultAsync(session.ProjectId, ConnectService.VaultTitleFromDocument(doc))
                    .GetAwaiter().GetResult();
                esiProjectId = link?.EsiProjectId;
                if (!string.IsNullOrWhiteSpace(esiProjectId))
                    session.EsiProjectId = esiProjectId;
            }
            catch (Exception ex)
            {
                _status.Text = $"Could not link Esi vault: {ex.Message}";
                return;
            }
        }

        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            _status.Text = "No Esi project linked - Connect (dc).";
            return;
        }

        _status.Text = "Checking fork gate (tip CAD + license)…";
        var licenseAccepted = false;
        try
        {
            var gate = EsiPlatformClient.GetForkGateAsync(esiProjectId!).GetAwaiter().GetResult();
            if (gate is null || gate.CanFork == false)
            {
                _status.Text = gate?.OpenExactHint
                    ?? gate?.Error
                    ?? "Cannot fork this vault yet (tip CAD required).";
                return;
            }

            if (gate.LicenseRequiresAccept)
            {
                try
                {
                    var goLic = new global::Rhino.Input.Custom.GetOption();
                    var licLabel = string.IsNullOrWhiteSpace(gate.LicenseTitle)
                        ? (gate.License ?? "vault license")
                        : gate.LicenseTitle!;
                    goLic.SetCommandPrompt($"Accept foreign vault license ({licLabel}) to fork?");
                    goLic.AcceptNothing(false);
                    var acceptOpt = goLic.AddOption("Accept");
                    var cancelOpt = goLic.AddOption("Cancel");
                    var licResult = goLic.Get();
                    if (licResult == global::Rhino.Input.GetResult.Cancel)
                        return;
                    if (licResult != global::Rhino.Input.GetResult.Option
                        || (goLic.Option()?.Index ?? cancelOpt) != acceptOpt)
                    {
                        _status.Text = "Accept the vault license to fork.";
                        return;
                    }

                    licenseAccepted = true;
                }
                catch
                {
                    _status.Text = "Accept the vault license to fork.";
                    return;
                }
            }
        }
        catch (Exception ex)
        {
            _status.Text = $"Fork gate failed: {ex.Message}";
            return;
        }

        var selectedRecordId = SelectedHistoryRow()?.RecordId;
        var defaultTitle = $"{ConnectService.VaultTitleFromDocument(doc) ?? "vault"}-fork";

        string title;
        try
        {
            var gs = new global::Rhino.Input.Custom.GetString();
            gs.SetCommandPrompt($"Fork vault name (Enter = \"{defaultTitle}\")");
            gs.SetDefaultString(defaultTitle);
            gs.AcceptNothing(true);
            var titleResult = gs.Get();
            if (titleResult == global::Rhino.Input.GetResult.Cancel)
                return;
            title = BranchNaming.Sanitize(gs.StringResult()) ?? defaultTitle;
        }
        catch
        {
            title = defaultTitle;
        }

        if (title.Length < 2)
        {
            _status.Text = "Fork name must be at least 2 characters.";
            return;
        }

        var vis = "private";
        try
        {
            var go = new global::Rhino.Input.Custom.GetOption();
            go.SetCommandPrompt("Fork visibility");
            go.AcceptNothing(true);
            var priv = go.AddOption("Private");
            var unlist = go.AddOption("Unlisted");
            var pub = go.AddOption("Public");
            var visResult = go.Get();
            if (visResult == global::Rhino.Input.GetResult.Cancel)
                return;
            if (visResult == global::Rhino.Input.GetResult.Option)
            {
                var idx = go.Option()?.Index ?? priv;
                if (idx == unlist) vis = "unlisted";
                else if (idx == pub) vis = "public";
                else vis = "private";
            }
        }
        catch
        {
            vis = "private";
        }

        var copyScope = "head";
        if (!string.IsNullOrEmpty(selectedRecordId))
        {
            try
            {
                var go = new global::Rhino.Input.Custom.GetOption();
                go.SetCommandPrompt("History to copy");
                go.AcceptNothing(true);
                var toPoint = go.AddOption("UpToSelected");
                var entire = go.AddOption("EntireVault");
                var scopeResult = go.Get();
                if (scopeResult == global::Rhino.Input.GetResult.Cancel)
                    return;
                if (scopeResult == global::Rhino.Input.GetResult.Option)
                {
                    var idx = go.Option()?.Index ?? toPoint;
                    copyScope = idx == entire ? "head" : "to_point";
                }
                else
                {
                    copyScope = "to_point";
                }
            }
            catch
            {
                copyScope = "to_point";
            }
        }

        _status.Text = "Packaging tip for Open Exact (never hollow)…";
        try
        {
            var tipRecordId = copyScope == "to_point" && !string.IsNullOrEmpty(selectedRecordId)
                ? selectedRecordId!
                : (session.TimelineHead ?? session.LandedRecordId ?? selectedRecordId);
            if (string.IsNullOrEmpty(tipRecordId))
            {
                _status.Text = "No tip to package. Model a bit, then Fork.";
                return;
            }

            var plugin = OooRhinoPlugin.Instance;
            if (plugin.Client is null)
            {
                _status.Text = "OOO Core client missing. Connect (dc).";
                return;
            }

            var prepared = ForkPackageService.PrepareOpenExactFork(
                doc,
                plugin.Client,
                session,
                tipRecordId!,
                tipCutoffInclusive: tipRecordId);
            if (!prepared.Ok || prepared.Package is null)
            {
                _status.Text = $"Fork failed: {prepared.Error ?? "could not package tip"}";
                return;
            }

            var pkg = prepared.Package;
            _status.Text = "Forking vault on Esi…";

            var hostPackage = new EsiPlatformClient.ForkHostPackagePayload
            {
                HostTool = "rhino",
                TipRecordId = pkg.TipRecordId,
                ParentVaultId = pkg.ParentVaultId,
                HistoryRecordIds = pkg.HistoryRecordIds.ToArray(),
                GeometryPoolHashes = pkg.PoolHashes.ToArray(),
                TipArtifact = new EsiPlatformClient.ForkTipArtifactPayload
                {
                    ContentType = "application/x-rhino-3dm",
                    ContentHash = pkg.TipArtifactHash,
                    ByteLength = pkg.TipByteLength,
                },
            };

            var result = EsiPlatformClient.ForkProjectAsync(
                    esiProjectId!,
                    title,
                    description: null,
                    visibility: vis,
                    copyScope: copyScope,
                    atEventId: copyScope == "to_point" ? selectedRecordId : null,
                    licenseAccepted: licenseAccepted,
                    hostPackage: hostPackage,
                    childVaultId: pkg.ChildVaultId)
                .GetAwaiter().GetResult();

            if (result?.Error is { Length: > 0 } err || result?.Project is null)
            {
                _status.Text = $"Fork failed: {result?.Error ?? "unknown error"}";
                return;
            }

            var newProjectId = result.Project.Id;
            var newVaultId = result.Fork?.ChildVaultId;
            if (string.IsNullOrWhiteSpace(newVaultId)) newVaultId = pkg.ChildVaultId;
            if (string.IsNullOrWhiteSpace(newVaultId)) newVaultId = newProjectId;

            // Open Exact: rebind to child Core vault (already cloned) and Land tip.
            var connect = ConnectService.Connect(
                doc,
                projectIdOverride: newVaultId,
                projectNameForCreate: result.Project.Title,
                quiet: false);
            session.EsiProjectId = newProjectId;

            if (connect == Result.Success)
            {
                // HARD LOCK: after Open Exact rebind, skip Land when canvas already is the tip.
                var pluginLand = OooRhinoPlugin.Instance.Client;
                if (pluginLand is not null)
                {
                    GeometryLock.LandUnlessAlreadyAtTip(
                        doc, session, pluginLand, pkg.TipRecordId, reason: "Fork Open Exact");
                }
            }

            var copied = result.Fork;
            _status.Text = connect == Result.Success
                ? $"Forked Open Exact → {result.Project.Title} ({copied?.EventsCopied ?? 0} events, {copied?.MomentsCopied ?? 0} moments)."
                : $"Fork created on Esi ({newProjectId}) but reconnect failed — Connect (dc) to {newVaultId}.";
            OooLog.Line(
                $"OOO: forked Esi vault {esiProjectId} → {newProjectId}, Core {pkg.ParentVaultId} → {newVaultId}.");
            RefreshHistory();
        }
        catch (Exception ex)
        {
            _status.Text = $"Fork failed: {ex.Message}";
        }
    }

    private LandService.LandResult? TryApplyLand(string recordId, string label, bool force, bool previewOnly)
    {
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null) return null;

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null) return null;

        var session = DocumentSession.ForDocument(_docSerial);
        session.LandedRecordLabel = label;
        _status.Text = previewOnly
            ? $"Previewing {label}…"
            : $"Landing {label}…";
        RhinoApp.Wait();

        var result = LandService.ApplySpatial(doc, session, plugin.Client, recordId, force, previewOnly);
        if (!result.Ok)
        {
            _status.Text = $"Land failed: {result.Error}";
            return result;
        }

        session.ViewingRecordId = recordId;
        if (!string.IsNullOrEmpty(session.LandedRecordId))
            session.SetPastEditBase(session.LandedRecordId!, label);
        if (!session.CompareActive)
            _status.Text = FormatLandStatus(label, result, recordId);
        else
            _status.Text = FormatCompareStatus(session, label);

        if (force)
        {
            _suppressPreview = true;
            HighlightRow(recordId);
            _suppressPreview = false;
        }

        return result;
    }

    private void ApplyLand(string recordId, string label, bool force, bool previewOnly)
    {
        TryApplyLand(recordId, label, force, previewOnly);
    }



    private static string FormatCompareStatus(DocumentSession session, string lookingLabel)
    {
        var working = session.CompareWorkingLabel ?? "tip";
        var same = string.Equals(
            session.CompareLookingRecordId,
            session.CompareWorkingRecordId,
            StringComparison.Ordinal);
        return same
            ? $"Compare · Looking = Working: {lookingLabel}"
            : $"Compare · Looking: {lookingLabel}  ·  Working tip held: {working}";
    }

    private static string TruncateStatus(string text, int max = 160)
    {
        if (string.IsNullOrEmpty(text) || text.Length <= max) return text;
        return text.Substring(0, max - 1) + "…";
    }

    private static string FormatLandStatus(string label, LandService.LandResult result, string recordId)

    {

        if (result.Applied > 0 || result.Hidden > 0)

        {

            return $"Preview: {label} — {result.Applied} updated"

                + (result.Hidden > 0 ? $", {result.Hidden} hidden" : "");

        }



        return string.Equals(result.RecordId, recordId, StringComparison.Ordinal)

            ? $"Preview: {label}"

            : $"Already at {label}";

    }



    private void HighlightRow(string recordId)
    {
        if (TryHighlightOnGrid(_momentsGrid, recordId))
            return;
        TryHighlightOnGrid(_grid, recordId);
    }

    private bool TryHighlightOnGrid(GridView grid, string recordId)
    {
        if (grid.DataStore is not System.Collections.Generic.IEnumerable<HistoryRow> rows)
            return false;
        var list = rows.ToList();
        var idx = list.FindIndex(r => r.RecordId == recordId);
        if (idx < 0) return false;
        _hereRecordId = recordId;
        _peekRecordId = recordId;
        grid.SelectRow(idx);
        SyncScrubFromGrid();
        InvalidateHistoryChrome();
        return true;
    }



    private void OnRetrySync()
    {
        var session = DocumentSession.ForDocument(_docSerial);
        var detail = OfflineQueueStatus.ForVault(session.ProjectId);
        _status.Text = detail.HasPending
            ? $"Retrying sync… {OfflineQueueStatus.StatusLine(session.ProjectId)}"
            : "Retrying sync…";
        EsiPlatformClient.EmitFireAndForget("offline.retry_clicked", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["journal"] = detail.JournalCount,
            ["outbox"] = detail.OutboxCount,
        });

        // Remint Core bearer before flush so Retry sync recovers without Dood
        // when only the hosted Core JWT expired.
        try
        {
            if (EsiPlatformClient.IsConfigured)
            {
                var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
                var plugin = OooRhinoPlugin.Instance;
                if (gate.Ok && plugin?.Client is not null && !string.IsNullOrWhiteSpace(gate.CoreToken))
                {
                    plugin.Client.SetBearerToken(gate.CoreToken);
                    DocumentSession.ClearAccessPause();
                }
                else if (!gate.Ok && gate.AccessDenied)
                {
                    _status.Text = "Sign-in expired. Re-run Doud from Esi -> /dood, then Retry sync.";
                    OfflineGapGuards.HandleFlushAuthOrRevoke(
                        session.ProjectId ?? "",
                        gate.Message ?? "Esi session expired");
                    RefreshHistory();
                    return;
                }
            }
        }
        catch
        {
            // Fall through to flush; item errors still report.
        }

        CaptureJournalFlushService.RequestFlush("history_retry");
        EsiOutboxFlushService.RequestFlush("history_retry");
        TipCadUploadService.FlushOutboxFireAndForget(session);
        CoreSyncService.RequestSync("history_retry");
        OfflineGapGuards.AlertCorruptOrDiskIfNeeded();
        RefreshHistory();
    }

    private void OnClearQueue()
    {
        var session = DocumentSession.ForDocument(_docSerial);
        var detail = OfflineQueueStatus.ForVault(session.ProjectId);
        if (!detail.HasPending)
        {
            _status.Text = "No local queue to clear.";
            return;
        }

        var answer = Dialogs.ShowMessage(
            $"Clear {detail.Total} queued local change(s) for this vault?\n"
            + "They will not upload to Core/Esi. This cannot be undone.",
            "OOO — clear offline queue?",
            ShowMessageButton.YesNo,
            ShowMessageIcon.Warning);
        if (answer != ShowMessageResult.Yes) return;

        OfflineGapGuards.ClearDeadQueues(session.ProjectId);
        _status.Text = "Local queue cleared.";
        RefreshHistory();
    }

    private void RefreshHistory()

    {

        var plugin = OooRhinoPlugin.Instance;

        var session = DocumentSession.ForDocument(_docSerial);

        // SoftPoll already reconciles account model; forcing on every capture made
        // history feel stuck and could race Solo Echo → Pair. Throttle via force:false.
        _ = SyncHostModelFromAccountAsync(force: false);

        if (plugin.Client is null || string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = DoodCopy.NotConnectedHint;
            _status.ToolTip = "Connect · Ctrl+Alt+C";
            BindChronicleRows(Array.Empty<HistoryRow>());
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            _land.Enabled = false;
            UpdateComposerChrome();
            RefreshHostModelDropDown();
            PopulateVaultAndSheets(session);
            return;
        }

        if (session.AccessPaused)
        {
            // Law 4.8: Seal UI hard lock - never skip Seals/Moments grid rebuild on pause.
            // Capture sync is paused; naming a Seal must still appear on the list.
            _land.Enabled = false;
            RefreshHostModelDropDown();
            ApplyHostModelUi();
            PopulateVaultAndSheets(session);
            UpdateAutoSealChrome();
            try
            {
                PopulateBranches(plugin.Client, session);
            }
            catch
            {
                // Branches need Core; Seals list still works offline.
            }

            try
            {
                HistoryResponse history;
                try
                {
                    history = RecoverHistory.LoadMerged(
                        plugin.Client, session.ProjectId!, session.TimelineId);
                    session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, history);
                    history = EchoSheetScope.FilterHistory(
                        session, history, RhinoDoc.FromRuntimeSerialNumber(_docSerial));
                    ReconcileOptimisticMoments(session.ProjectId!, history);
                }
                catch
                {
                    history = new HistoryResponse
                    {
                        TimelineHead = session.TimelineHead,
                        Entries = Array.Empty<HistoryEntry>(),
                    };
                }

                _suppressPreview = true;
                try
                {
                    if (string.IsNullOrEmpty(_sealFocusTipId)
                        && _historyTab != HistoryTabKind.Moments)
                        BindChronicleRows(BuildSealListRows(session, history));
                    else
                    {
                        // Moments tab or Seal drill-in while paused: local capture log for this sheet.
                        var rows = new List<HistoryRow>();
                        foreach (var e in history.Entries ?? Array.Empty<HistoryEntry>())
                        {
                            var sealName = SealStore.NameFor(session.ProjectId!, e.RecordId);
                            rows.Add(new HistoryRow
                            {
                                RecordId = e.RecordId,
                                Time = e.Timestamp,
                                Label = string.IsNullOrEmpty(sealName)
                                    ? (e.Label ?? e.RecordId)
                                    : $"◆ {sealName}",
                                Actor = e.Actor,
                                Kind = string.IsNullOrEmpty(sealName)
                                    ? HistoryRowKind.Moment
                                    : HistoryRowKind.Seal,
                            });
                        }

                        if (rows.Count == 0 && !string.IsNullOrEmpty(session.TimelineHead))
                        {
                            rows.Add(new HistoryRow
                            {
                                RecordId = session.TimelineHead!,
                                Time = "",
                                Label = "(sync paused - local tip only)",
                                Actor = session.Actor ?? "",
                                Kind = HistoryRowKind.Working,
                            });
                        }

                        rows.Reverse();
                        BindChronicleRows(rows);
                    }

                    if (!string.IsNullOrEmpty(_pendingSelectSealId))
                    {
                        HighlightRow(_pendingSelectSealId!);
                        _pendingSelectSealId = null;
                    }
                }
                finally
                {
                    _suppressPreview = false;
                }

                UpdateHistoryTabChrome();
                PopulateLookSeals(session);
                UpdateCompareChrome(session);
                UpdateKnifeChrome(session);
            }
            catch (Exception ex)
            {
                _status.Text = $"Sync paused - could not refresh Seals: {ex.Message}";
                return;
            }

            _status.Text =
                "Sync paused - Seals still work on this machine. "
                + "Retry sync when Core is back. Land still works from this machine.";
            _retrySync.Enabled = true;
            return;
        }



        _land.Enabled = OooRhinoFeature.LandEnabled;
        RefreshHostModelDropDown();
        ApplyHostModelUi();
        PopulateVaultAndSheets(session);


        try

        {

            PopulateBranches(plugin.Client, session);

            var history = RecoverHistory.LoadMerged(plugin.Client, session.ProjectId!, session.TimelineId);

            // Vault Core history is shared; UI lists only the active sheet (ADR-016).
            // Filter BEFORE tip merge so another sheet's tip cannot become Working / Land target.
            history = EchoSheetScope.FilterHistory(
                session, history, RhinoDoc.FromRuntimeSerialNumber(_docSerial));
            ReconcileOptimisticMoments(session.ProjectId!, history);
            // Never rewind tip after a just-submitted moment (that forced concurrent forks).
            session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, history);

            var viewing = session.ViewingRecordId ?? session.LandedRecordId;

            var atLatest = viewing is not null

                && !string.IsNullOrEmpty(history.TimelineHead)

                && string.Equals(viewing, history.TimelineHead, StringComparison.Ordinal);



            var unsaved = HistoryIndexService.CountRecordsAfter(session.SyncedRecordId, history);
            var savedNote = string.IsNullOrEmpty(session.SyncedRecordId)
                ? ""
                : unsaved > 0
                    ? $" — saved @ sync, +{unsaved} unsaved in memory"
                    : " — saved matches head";

            var branchEntry = BranchRegistry.TryGet(session.ProjectId!, session.TimelineId);
            var genNote = TimelineFamily.IsRoot(session.TimelineId)
                ? ""
                : $" · {TimelineFamily.GenerationLabel(session.ProjectId!, session.TimelineId)}";
            var branchNote = branchEntry is null
                ? genNote
                : $" — {BranchLabel(session.ProjectId!, session.TimelineId)}{genNote}"
                  + (history.Entries.Length > 0
                      ? $" ({history.Entries.Length} records, +{BranchHistory.BranchOnlyCount(history, session.TimelineId, branchEntry?.ForkRecordId)} on line)"
                      : "");

            var queueDetail = OfflineQueueStatus.ForVault(session.ProjectId);
            var offlineNote = "";
            if (queueDetail.HasPending
                || queueDetail.NeedsEchoSetup
                || queueDetail.DiskFullRisk
                || queueDetail.CorruptLinesSkipped > 0
                || queueDetail.WarnAgeExceeded)
            {
                offlineNote = " · " + OfflineQueueStatus.StatusLine(session.ProjectId);
            }

            var sessionHead = session.TimelineHead;
            var headIsLocal = OfflineQueueStatus.IsLocalOnlyRecord(session.ProjectId, sessionHead);
            var headDisplay = history.TimelineHead ?? "-";
            if (headIsLocal && !string.IsNullOrWhiteSpace(sessionHead))
                headDisplay = $"{sessionHead} (local-only)";
            else if (!string.IsNullOrWhiteSpace(sessionHead)
                     && sessionHead!.StartsWith("rec_local_", StringComparison.Ordinal))
                headDisplay = $"{IdRemapStore.ResolveRecord(session.ProjectId!, sessionHead)}";

            _retrySync.Enabled = queueDetail.HasPending || CoreWatchService.IsCoreDown;
            _retrySync.ToolTip = queueDetail.HasPending
                ? OfflineQueueStatus.StatusLine(session.ProjectId)
                : "Flush local capture journal and Esi outbox, then pull Core sync.";
            _clearQueue.Enabled = queueDetail.HasPending;
            _clearQueue.ToolTip = queueDetail.HasPending
                ? $"Clear {queueDetail.Total} queued local change(s) for this vault."
                : "No local queue to clear.";

            var place = _historyTab == HistoryTabKind.Moments
                ? "Moments"
                : !string.IsNullOrEmpty(_sealFocusTipId)
                    ? (_sealFocusTipId == WorkingFocusKey ? "Working" : "This Seal")
                    : "Seals";
            var wait = queueDetail.HasPending ? $" · {queueDetail.Total} waiting" : "";
            var look = session.CompareActive
                ? " · Compare"
                : viewing is not null && !atLatest
                    ? " · preview"
                    : "";
            _status.Text = place + look + wait;
            _status.ToolTip = $"Sheet {session.ProjectId} - head: {headDisplay}"
                + branchNote
                + savedNote
                + (session.CompareActive
                    ? ""
                    : (viewing is not null
                        ? atLatest ? " - viewing: latest" : $" - preview: {viewing}"
                        : " - hover to preview · click to travel"))
                + " · " + MistCollabService.FormatLiveStatus(session)
                + offlineNote;
            UpdateComposerChrome();
            UpdateCompareChrome(session);
            UpdateKnifeChrome(session);
            if (!_analyticsPanelOpened)
            {
                _analyticsPanelOpened = true;
                EsiPlatformClient.EmitFireAndForget("history.panel.opened");
            }

            var forkRecordId = branchEntry?.ForkRecordId;
            string? firstBranchRecordId = null;
            if (!string.Equals(session.TimelineId, "tl_main", StringComparison.Ordinal))
            {
                firstBranchRecordId = history.Entries
                    .FirstOrDefault(e => string.Equals(e.TimelineId, session.TimelineId, StringComparison.Ordinal))
                    ?.RecordId;
            }

            // Suppress for the whole grid rewrite: assigning DataStore fires SelectionChanged
            // before HighlightRow, which used to preview-Land and re-enter PostRecordWork forever.
            _suppressPreview = true;
            try
            {
                UpdateHistoryTabChrome();

                // Left pane: always Seals. Right pane: Moments for open Seal / full log.
                var seals = BuildSealListRows(session, history);
                BindSealsRows(seals);

                if (!_momentsCollapsed && MomentsContentActive)
                {
                    var moments = BuildMomentListRows(
                        session,
                        history,
                        forkRecordId,
                        firstBranchRecordId);
                    BindMomentsRows(moments);
                }
                else if (!_momentsCollapsed)
                {
                    BindMomentsRows(new[]
                    {
                        new HistoryRow
                        {
                            RecordId = "",
                            Time = "",
                            Label = "Pick a Seal · or open Moments",
                            Actor = "",
                            Kind = HistoryRowKind.Moment,
                        },
                    });
                }
                else
                {
                    BindMomentsRows(Array.Empty<HistoryRow>());
                }

                if (OooRhinoFeature.ForwardEnabled)
                    RefreshOrwdSuggestions();

                if (!string.IsNullOrEmpty(_pendingSelectSealId))
                {
                    HighlightRow(_pendingSelectSealId!);
                    _pendingSelectSealId = null;
                }
                else if (!string.IsNullOrEmpty(viewing)
                         && (_historyTab == HistoryTabKind.Moments
                             || !string.IsNullOrEmpty(_sealFocusTipId)))
                    HighlightRow(viewing);
                else if (!string.IsNullOrEmpty(_sealFocusTipId)
                         && !string.Equals(_sealFocusTipId, WorkingFocusKey, StringComparison.Ordinal))
                    HighlightRow(_sealFocusTipId!);
            }
            finally
            {
                _suppressPreview = false;
            }

        }

        catch (Exception ex)

        {

            _status.Text = $"Error: {ex.Message}";

        }

    }



    private async Task SyncHostModelFromAccountAsync(bool force)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (!force && (DateTime.UtcNow - _lastHostModelAccountSync).TotalSeconds < 45)
            return;
        _lastHostModelAccountSync = DateTime.UtcNow;
        try
        {
            var ok = await EsiPlatformClient.RefreshHostModelFromAccountAsync().ConfigureAwait(false);
            if (!ok) return;
            Application.Instance.AsyncInvoke(() =>
            {
                RefreshHostModelDropDown();
                ApplyHostModelUi();
            });
        }
        catch
        {
            // best-effort account sync
        }
    }

    private void OnHostModelSelectedKeyChanged(object? sender, EventArgs e) => OnHostModelChanged();

    private void RefreshHostModelDropDown()
    {
        // Unsubscribe so Eto does not fire SelectedKeyChanged after suppress clears
        // (that race re-selected Echo+ORWD Pair right after Solo Echo).
        _hostModel.SelectedKeyChanged -= OnHostModelSelectedKeyChanged;
        _suppressHostModel = true;
        try
        {
            _hostModel.Items.Clear();
            var models = HostModelSelection.Models;
            if (models.Count == 0)
            {
                _hostModel.Items.Add(new ListItem
                {
                    Key = HostModelSelection.ActiveModelId,
                    Text = HostModelSelection.ActiveModelId + " (connect for list)",
                });
                _hostModel.SelectedKey = HostModelSelection.ActiveModelId;
                return;
            }

            foreach (var m in models)
            {
                var tag = string.IsNullOrWhiteSpace(m.Tag) ? "" : $"  {m.Tag}";
                var locked = m.Entitled ? "" : "  · Locked";
                _hostModel.Items.Add(new ListItem
                {
                    Key = m.Id,
                    Text = $"{m.Label}{tag}{locked}",
                });
            }

            var active = HostModelSelection.ActiveModelId;
            var match = _hostModel.Items.OfType<ListItem>()
                .FirstOrDefault(i => string.Equals(i.Key, active, StringComparison.OrdinalIgnoreCase));
            if (match is not null)
                _hostModel.SelectedKey = match.Key;
            // Do not fall back to Items[0] (often Echo+ORWD Pair) - that stomps Solo Echo.
        }
        finally
        {
            _suppressHostModel = false;
            _hostModel.SelectedKeyChanged += OnHostModelSelectedKeyChanged;
            SyncModelChip();
        }
    }

    private void OnHostModelChanged()
    {
        if (_suppressHostModel) return;
        var key = _hostModel.SelectedKey;
        if (string.IsNullOrWhiteSpace(key)) return;
        var model = HostModelSelection.Models.FirstOrDefault(m =>
            string.Equals(m.Id, key, StringComparison.OrdinalIgnoreCase));
        if (model is { Entitled: false })
        {
            _status.Text = $"{HostModelChipLabel(model)} is locked.";
            RefreshHostModelDropDown();
            return;
        }

        var traceWasOn = OooRhinoFeature.TraceEnabled;
        if (!HostModelSelection.TrySelect(key, out var message))
        {
            _status.Text = message;
            RefreshHostModelDropDown();
            return;
        }

        // Leaving Solo Trace / Trace combo: put the pad away (ghosts belong to Trace only).
        if (traceWasOn && !OooRhinoFeature.TraceEnabled)
        {
            var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
            var session = DocumentSession.ForDocument(_docSerial);
            if (doc is not null)
                TraceGeometryService.ClearDimGhosts(doc, session);
            session.TraceActive = false;
            session.TraceLastStack = null;
            session.TracePageCount = 0;
            session.TraceFocusIndex = 0;
        }

        RefreshHostModelDropDown();
        ApplyHostModelUi();
        _status.Text = message;
        // Solo Echo must hide ORWD chrome immediately; Pair re-shows it on select.
        if (!OooRhinoFeature.ForwardEnabled)
        {
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            _suggestHint.Text = "ORWD visual next needs ORWD (Solo ORWD or Echo + ORWD).";
            _status.Text = message + " · ORWD suggest off for this host model.";
        }
        else
            RefreshOrwdSuggestions();
        if (OooRhinoFeature.TraceEnabled)
            _status.Text = message + " · Trace pad available (Trace is its own model until paired).";
    }

    private void ApplyHostModelUi()
    {
        var echo = OooRhinoFeature.EchoBranchEnabled;
        var explore = OooRhinoFeature.EchoBranchEnabled || OooRhinoFeature.ForwardEnabled;
        var forward = OooRhinoFeature.ForwardEnabled;
        var mist = OooRhinoFeature.MistEnabled;
        // Explore sandbox: Echo Memory or Solo ORWD. Knife under Explore; Zip only when knifed.
        _newExplore.Visible = explore;
        _returnToMain.Visible = explore;
        _knife.Visible = echo;
        // Seal names moments after ORWD Accept (and Echo milestones). Keep on for ORWD alone.
        _seal.Visible = echo || forward;
        _sealName.Visible = echo || forward;
        _compare.Visible = echo && _moreOpen;
        _fork.Visible = echo && _moreOpen;
        _refreshSuggest.Visible = forward;
        _suggestGrid.Visible = forward;
        _suggestHint.Visible = forward;
        _acceptSuggest.Visible = forward;
        _rejectSuggest.Visible = forward;
        _briefBox.Visible = forward;
        _saveBrief.Visible = forward;
        _landSaved.Visible = false;
        _landHead.Visible = OooRhinoFeature.LandEnabled;
        _land.Enabled = OooRhinoFeature.LandEnabled;
        UpdateComposerChrome();

        UpdateTraceChrome(DocumentSession.ForDocument(_docSerial), stack: null);

        // Individual Mist buttons stay model-gated; Live panel visibility is disclosure-driven.
        _presence.Visible = mist;
        _liveStart.Visible = mist;
        _liveJoin.Visible = mist;
        _livePoll.Visible = mist;
        _liveLeave.Visible = mist;
        _liveEnd.Visible = mist;
        _livePublish.Visible = mist;
        _liveClaim.Visible = mist;
        _liveCheckpoint.Visible = mist;
        _linkPart.Visible = mist;
        _editPart.Visible = mist;

        ApplyCalmDisclosure();

        var session = DocumentSession.ForDocument(_docSerial);
        if (explore && !string.IsNullOrEmpty(session.ProjectId))
        {
            _newExplore.Enabled = TimelineFamily.IsRoot(session.TimelineId);
            _returnToMain.Enabled = !TimelineFamily.IsRoot(session.TimelineId);
            if (echo)
            {
                // Zip chrome: knifed child only (block-update). Branch Merge stays under Branch panel.
                _zip.Visible = session.IsKnifedChild;
                _zip.Enabled = session.IsKnifedChild
                               && !BranchRegistry.IsMerged(session.ProjectId!, session.TimelineId);
                _mergeBranch.Enabled = !TimelineFamily.IsRoot(session.TimelineId)
                                       && !BranchRegistry.IsMerged(session.ProjectId!, session.TimelineId);
            }
        }

        UpdateKnifeChrome(session);
    }

    /// <summary>Called by live sync — refresh model dropdown/gates without reloading history.</summary>
    internal void RefreshHostModelUiOnly()
    {
        RefreshHostModelDropDown();
        ApplyHostModelUi();
        if (!OooRhinoFeature.ForwardEnabled)
        {
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            _suggestHint.Text = "ORWD visual next needs ORWD (Solo ORWD or Echo + ORWD).";
        }
        else
        {
            RefreshOrwdSuggestions();
        }
    }

    private void OnSuggestSelected()
    {
        if (_suggestGrid.SelectedItem is not SuggestRow row) return;

        var applyAs = string.IsNullOrWhiteSpace(row.ApplyAs) ? "explore_rebuild" : row.ApplyAs;

        if (row.Id == "structural-new-explore" || applyAs == "explore_only")
        {
            ClearPendingOrwdProposal();
            OnNewExplore();
            return;
        }

        if (row.Id == "structural-set-brief" || applyAs == "brief")
        {
            ClearPendingOrwdProposal();
            _briefBox.Focus();
            _status.Text = "Type what you are building (e.g. house massing), then Save brief.";
            return;
        }

        var evidence = row.Evidence.Length > 0 ? row.Evidence[0] : null;
        if (string.IsNullOrEmpty(evidence))
        {
            ClearPendingOrwdProposal();
            _status.Text = $"ORWD: {row.Label} - no evidence record (not geometry-ready)";
            return;
        }

        if (!row.GeometryReady)
        {
            ClearPendingOrwdProposal();
            _status.Text = $"ORWD: {row.Label} - hollow proposal (no rebuildable geometry). Keep modeling or pick another row.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        _orwdPreviewRestoreRecordId =
            session.ViewingRecordId
            ?? session.LandedRecordId
            ?? session.TimelineHead;
        _orwdPendingScope = doc is not null ? ScopeCapture.ActiveScopeFromSelection(doc) : null;

        var result = TryApplyLand(evidence, row.Label, force: true, previewOnly: true);
        if (result is null || !result.Value.Ok)
        {
            ClearPendingOrwdProposal();
            return;
        }

        _orwdPreviewApplied = result.Value.Applied;
        _orwdPreviewSkipped = result.Value.Skipped;
        _pendingOrwdProposal = row;

        var quality = FormatOrwdLandQuality(result.Value);
        var scopeLine = string.IsNullOrWhiteSpace(_orwdPendingScope)
            ? ""
            : $" · scope {_orwdPendingScope}";
        var acceptOk = result.Value.Applied > 0 || result.Value.Skipped == 0;
        _acceptSuggest.Enabled = acceptOk;
        _rejectSuggest.Enabled = true;

        if (!acceptOk)
        {
            _status.Text =
                $"ORWD visual aid incomplete: {row.Label} ({quality}). Reject or pick another - Accept blocked.";
            return;
        }

        _status.Text =
            $"ORWD visual aid: {row.Label} ({quality}){scopeLine}. Accept to keep on explore, Reject to restore, then Seal.";
        if (!string.IsNullOrEmpty(row.Hint))
            OooLog.Line($"OOO ORWD: {row.Hint}");
    }

    private void OnAcceptOrwdProposal()
    {
        if (_pendingOrwdProposal is not SuggestRow row)
        {
            _status.Text = "Select a Visual next row first (preview), then Accept.";
            return;
        }

        if (!row.GeometryReady)
        {
            _status.Text = "This proposal is not geometry-ready. Reject or pick another.";
            return;
        }

        var evidence = row.Evidence.Length > 0 ? row.Evidence[0] : null;
        if (string.IsNullOrEmpty(evidence))
        {
            _status.Text = $"ORWD: {row.Label} - no evidence to accept";
            return;
        }

        if (_orwdPreviewApplied == 0 && _orwdPreviewSkipped > 0)
        {
            _status.Text = "Accept blocked: preview had no rebuildable geometry (pool misses).";
            return;
        }

        if (!EnsureOrwdExploreForSuggest(row.Label, out var exploreErr))
        {
            _status.Text = exploreErr;
            return;
        }

        var result = TryApplyLand(evidence, row.Label, force: true, previewOnly: false);
        if (result is null || !result.Value.Ok)
            return;

        var quality = FormatOrwdLandQuality(result.Value);
        var scopeLine = string.IsNullOrWhiteSpace(_orwdPendingScope)
            ? ""
            : $" · scope {_orwdPendingScope}";
        _status.Text =
            $"ORWD accepted on explore: {row.Label} ({quality}){scopeLine}. Seal this moment to name it.";
        if (string.IsNullOrWhiteSpace(_sealName.Text))
            _sealName.Text = TruncateSealName(row.Label);
        _sealName.Focus();
        ClearPendingOrwdProposal();
        RefreshHistory();
        RefreshOrwdSuggestions();
    }

    private void OnRejectOrwdProposal()
    {
        if (_pendingOrwdProposal is null && string.IsNullOrEmpty(_orwdPreviewRestoreRecordId))
        {
            _status.Text = "Nothing to reject.";
            return;
        }

        var restoreId = _orwdPreviewRestoreRecordId;
        ClearPendingOrwdProposal();

        if (string.IsNullOrEmpty(restoreId))
        {
            _status.Text = "ORWD preview rejected (no restore tip).";
            return;
        }

        var result = TryApplyLand(restoreId, "ORWD reject restore", force: true, previewOnly: false);
        if (result is null || !result.Value.Ok)
            return;

        _status.Text = $"ORWD rejected - canvas restored ({FormatOrwdLandQuality(result.Value)}).";
        RefreshHistory();
    }

    private void ClearPendingOrwdProposal()
    {
        _pendingOrwdProposal = null;
        _orwdPreviewRestoreRecordId = null;
        _orwdPendingScope = null;
        _orwdPreviewApplied = 0;
        _orwdPreviewSkipped = 0;
        _acceptSuggest.Enabled = false;
        _rejectSuggest.Enabled = false;
    }

    private static string FormatOrwdLandQuality(LandService.LandResult result)
    {
        if (result.Skipped > 0)
            return $"{result.Applied} applied, {result.Skipped} missing";
        if (result.Hidden > 0)
            return $"{result.Applied} applied, {result.Hidden} hidden";
        return $"{result.Applied} applied";
    }

    private static string TruncateSealName(string label)
    {
        var s = label.Trim();
        if (s.Length <= 48) return s;
        return s.Substring(0, 47) + "…";
    }

    private void OnSaveOrwdBrief()
    {
        var intent = (_briefBox.Text ?? "").Trim();
        if (intent.Length == 0)
        {
            _status.Text = "Enter a brief first (what are you building?).";
            _briefBox.Focus();
            return;
        }

        if (!OooRhinoFeature.ForwardEnabled)
        {
            _status.Text = "ORWD is off for this host model.";
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _status.Text = "Connect first.";
            return;
        }

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId) || !EsiPlatformClient.IsConfigured)
        {
            _status.Text = "ORWD brief needs Esi sign-in and a linked vault.";
            return;
        }

        _status.Text = "Saving brief…";
        var capturedEsi = esiProjectId;
        var capturedIntent = intent;
        _ = System.Threading.Tasks.Task.Run(async () =>
        {
            try
            {
                var ok = await EsiPlatformClient
                    .SaveOrwdBriefAsync(capturedEsi, capturedIntent, CadHostTool.Rhino, helpMode: "3d")
                    .ConfigureAwait(false);
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (!ok)
                    {
                        _status.Text = "Could not save brief. Check ORWD entitlement and try again.";
                        return;
                    }
                    _status.Text = $"Brief saved: \"{TruncateSealName(capturedIntent)}\". Refreshing Visual next…";
                    RefreshOrwdSuggestions();
                }));
            }
            catch (Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    _status.Text = $"Save brief failed: {ex.Message}";
                }));
            }
        });
    }

    /// <summary>Open (or keep) an explore sheet so visual next never mutates main.</summary>
    private bool EnsureOrwdExploreForSuggest(string suggestLabel, out string error)
    {
        error = "";
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        if (doc is null)
        {
            error = "No active Rhino document.";
            return false;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            error = "Connect first.";
            return false;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (!TimelineFamily.IsRoot(session.TimelineId))
            return true;

        var result = ExploreService.CreateFromCurrent(doc, session, plugin.Client, interactiveName: false);
        if (!result.Ok)
        {
            error = result.Error ?? "Could not open ORWD explore.";
            return false;
        }

        return true;
    }

    /// <summary>ORWD Cursor-for-geometry: load visual next candidates from Esi.</summary>
    private void RefreshOrwdSuggestions()
    {
        if (!OooRhinoFeature.ForwardEnabled)
        {
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            return;
        }

        var session = DocumentSession.ForDocument(_docSerial);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            return;
        }

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId) || !EsiPlatformClient.IsConfigured)
        {
            _suggestHint.Text = OooRhinoFeature.EchoBranchEnabled
                ? "ORWD visual next needs ORWD Setup and a linked vault."
                : "ORWD visual next needs ORWD Setup (Echo optional) and a linked vault.";
            _suggestGrid.DataStore = Array.Empty<SuggestRow>();
            return;
        }

        var branch = BranchService.ChronicleBranchLabel(session.ProjectId!, session.TimelineId);
        var capturedEsi = esiProjectId;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        var scope = doc is not null ? ScopeCapture.ActiveScopeFromSelection(doc) : null;
        _suggestHint.Text = "Loading visual next…";

        _ = System.Threading.Tasks.Task.Run(async () =>
        {
            try
            {
                var bundle = await EsiPlatformClient
                    .FetchOrwdSuggestBundleAsync(capturedEsi, branch, CadHostTool.Rhino, scope)
                    .ConfigureAwait(false);
                var brief = await EsiPlatformClient
                    .FetchOrwdBriefAsync(capturedEsi, scope, CadHostTool.Rhino)
                    .ConfigureAwait(false);
                var candidates = bundle.Candidates;
                var rows = candidates.Select(c =>
                {
                    var evidence = c.EvidenceRecordIds ?? Array.Empty<string>();
                    var applyAs = string.IsNullOrWhiteSpace(c.ApplyAs) ? "explore_rebuild" : c.ApplyAs!;
                    var ready = c.GeometryReady
                        ?? (evidence.Length > 0
                            && (applyAs == "explore_rebuild" || applyAs == "preview"));
                    var visual = !ready
                        ? "hollow"
                        : !string.IsNullOrWhiteSpace(c.PreviewUrl)
                            ? "thumb"
                            : "geom";
                    return new SuggestRow
                    {
                        Id = c.Id,
                        Label = c.Label,
                        Cad = string.IsNullOrWhiteSpace(c.ProposedChangeClass)
                            ? (c.Tool ?? CadHostTool.Rhino)
                            : $"{c.Tool ?? CadHostTool.Rhino} · {c.ProposedChangeClass}",
                        Hint = c.PreviewHint ?? c.Rationale ?? "",
                        Evidence = evidence,
                        ApplyAs = applyAs,
                        GeometryReady = ready,
                        Visual = visual,
                        PreviewUrl = c.PreviewUrl,
                    };
                }).ToList();

                var phaseHint = bundle.OnboardingHint;
                var helpLine = !string.IsNullOrWhiteSpace(bundle.HelpMode)
                    ? $" · {bundle.HelpMode}"
                    : "";
                var scopeLine = !string.IsNullOrWhiteSpace(bundle.ActiveScope)
                    ? $" · scope {bundle.ActiveScope}"
                    : "";

                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (brief is not null && !string.IsNullOrWhiteSpace(brief.IntentText)
                        && string.IsNullOrWhiteSpace(_briefBox.Text))
                        _briefBox.Text = brief.IntentText;
                    _suggestGrid.DataStore = rows;
                    if (rows.Count == 0)
                    {
                        _suggestHint.Text = phaseHint
                            ?? "No visual next yet - keep modeling so Echo can warm ORWD, or set a brief.";
                        return;
                    }
                    _suggestHint.Text = (phaseHint ?? $"ORWD visual next ({rows.Count})")
                        + helpLine
                        + scopeLine
                        + " - click visual aid, Accept / Reject, then Seal. hollow = not geometry-ready.";
                    ClearPendingOrwdProposal();
                }));
            }
            catch (Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    _suggestHint.Text = $"ORWD suggest failed: {ex.Message}";
                    _suggestGrid.DataStore = Array.Empty<SuggestRow>();
                }));
            }
        });
    }

    private sealed class SuggestRow
    {
        public string Id { get; set; } = "";
        public string Label { get; set; } = "";
        public string Cad { get; set; } = "";
        public string Hint { get; set; } = "";
        public string Visual { get; set; } = "-";
        public string? PreviewUrl { get; set; }
        public string ApplyAs { get; set; } = "explore_rebuild";
        public bool GeometryReady { get; set; }
        public string[] Evidence { get; set; } = Array.Empty<string>();
    }

    private enum HistoryRowKind { Moment, Seal, Working }

    private sealed class HistoryRow
    {
        public string RecordId { get; set; } = "";
        public string Time { get; set; } = "";
        public string Label { get; set; } = "";
        public string Actor { get; set; } = "";
        public HistoryRowKind Kind { get; set; } = HistoryRowKind.Moment;
        public bool Nested { get; set; }

        public string ChronicleLine
        {
            get
            {
                var when = CompactChronicleTime(Time);
                var line = string.IsNullOrEmpty(when) ? Label : $"{Label}   {when}";
                return Nested ? "    " + line : line;
            }
        }
    }

    private static string CompactChronicleTime(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        if (DateTimeOffset.TryParse(raw, out var dto))
        {
            var local = dto.ToLocalTime();
            var today = DateTime.Today;
            if (local.Date == today) return local.ToString("h:mm tt");
            if (local.Year == today.Year) return local.ToString("MMM d  h:mm tt");
            return local.ToString("MMM d yyyy");
        }
        return raw.Trim();
    }

    private List<HistoryRow> BuildMomentListRows(
        DocumentSession session,
        HistoryResponse history,
        string? forkRecordId,
        string? firstBranchRecordId)
    {
        IReadOnlyList<string>? sealSpan = null;
        var tipForSpan = _sealFocusTipId;
        var workingOpen = string.Equals(tipForSpan, WorkingFocusKey, StringComparison.Ordinal);
        var fullMoments = _historyTab == HistoryTabKind.Moments && string.IsNullOrEmpty(tipForSpan);

        if (!fullMoments && !string.IsNullOrEmpty(tipForSpan) && !string.IsNullOrEmpty(session.ProjectId))
        {
            if (workingOpen)
            {
                var tip = history.TimelineHead ?? session.TimelineHead ?? "";
                var docForSpan = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
                sealSpan = string.IsNullOrEmpty(tip)
                    ? Array.Empty<string>()
                    : SealSpan.RecordIdsUnsealedWorking(
                        session.ProjectId!,
                        session.TimelineId,
                        tip,
                        history.Entries,
                        sheetScoped: true,
                        session,
                        docForSpan);
            }
            else
            {
                sealSpan = SealSpan.RecordIdsLeadingToTip(
                    session.ProjectId!,
                    tipForSpan!,
                    history.Entries,
                    sheetScoped: true,
                    session,
                    RhinoDoc.FromRuntimeSerialNumber(_docSerial));
            }
        }

        var rows = history.Entries
            .Where(e => !SelfLearnService.IsInternalTimelineLabel(e.Label))
            .Where(e => sealSpan is null || SealSpan.IsInSpan(sealSpan, e.RecordId))
            .Select(e =>
            {
                var label = string.IsNullOrWhiteSpace(e.Label) ? e.RecordId : e.Label!;
                var isSaved = !string.IsNullOrEmpty(session.SyncedRecordId)
                    && string.Equals(e.RecordId, session.SyncedRecordId, StringComparison.Ordinal);
                if (isSaved)
                    label = "[saved] " + label;

                if (firstBranchRecordId is not null
                    && string.Equals(e.RecordId, firstBranchRecordId, StringComparison.Ordinal))
                    label = "[branch start] " + label;

                if (!string.IsNullOrEmpty(forkRecordId)
                    && string.Equals(e.RecordId, forkRecordId, StringComparison.Ordinal))
                    label = "[fork] " + label;

                if (OfflineQueueStatus.IsLocalOnlyRecord(session.ProjectId, e.RecordId))
                    label = "[local-only] " + label;

                var sealName = SealStore.NameFor(session.ProjectId!, e.RecordId);
                if (!string.IsNullOrEmpty(sealName))
                    label = $"◆ {sealName} · {label}";
                else if (sealSpan is not null
                    && !workingOpen
                    && string.Equals(e.RecordId, tipForSpan, StringComparison.Ordinal))
                    label = "◆ tip · " + label;
                else if (sealSpan is not null)
                    label = "· " + label;

                return new HistoryRow
                {
                    RecordId = e.RecordId,
                    Time = e.Timestamp,
                    Label = label,
                    Actor = e.Actor,
                    Kind = HistoryRowKind.Moment,
                };
            }).ToList();

        if (rows.Count == 0 && sealSpan is not null)
        {
            rows.Add(new HistoryRow
            {
                RecordId = workingOpen
                    ? (history.TimelineHead ?? session.TimelineHead ?? "")
                    : (tipForSpan ?? ""),
                Time = "",
                Label = workingOpen
                    ? "(no unsealed moments yet - keep modeling)"
                    : "(no moments in this Seal span)",
                Actor = "",
                Kind = HistoryRowKind.Moment,
            });
        }

        return rows;
    }

    private List<HistoryRow> BuildSealListRows(DocumentSession session, HistoryResponse history)
    {
        var rows = new List<HistoryRow>();
        var tl = string.IsNullOrEmpty(session.TimelineId) ? "tl_main" : session.TimelineId;
        var doc = RhinoDoc.FromRuntimeSerialNumber(_docSerial);
        // Prefer sheet-filtered head; do not fall back to a former sheet's vault tip on NewSheet.
        var tip = history.TimelineHead ?? "";
        if (string.IsNullOrEmpty(tip)
            && !string.IsNullOrEmpty(session.TimelineHead)
            && history.Entries.Any(e =>
                string.Equals(e.RecordId, session.TimelineHead, StringComparison.Ordinal)))
        {
            tip = session.TimelineHead!;
        }

        var byId = (history.Entries ?? Array.Empty<HistoryEntry>())
            .GroupBy(e => e.RecordId, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.Last(), StringComparer.Ordinal);

        var chapters = new List<HistoryRow>();
        foreach (var seal in EchoSheetScope.SealsForActiveSheet(session, doc))
        {
            var stl = string.IsNullOrEmpty(seal.TimelineId) ? "tl_main" : seal.TimelineId;
            if (!string.Equals(stl, tl, StringComparison.Ordinal)) continue;

            byId.TryGetValue(seal.RecordId, out var tipEntry);
            var time = tipEntry?.Timestamp ?? seal.SealedAt;
            var actor = tipEntry?.Actor ?? session.Actor ?? "rhino-user";
            var chapter = new HistoryRow
            {
                RecordId = seal.RecordId,
                Time = time,
                Label = seal.Name,
                Actor = actor,
                Kind = HistoryRowKind.Seal,
            };
            chapters.Add(chapter);
        }

        chapters = chapters
            .OrderByDescending(r => r.Time ?? "", StringComparer.Ordinal)
            .ThenByDescending(r => r.RecordId, StringComparer.Ordinal)
            .ToList();

        HistoryRow? workingRow = null;
        IReadOnlyList<string> workingIds = Array.Empty<string>();
        if (!string.IsNullOrEmpty(tip) && !string.IsNullOrEmpty(session.ProjectId))
        {
            workingIds = SealSpan.RecordIdsUnsealedWorking(
                session.ProjectId!,
                tl,
                tip,
                history.Entries ?? Array.Empty<HistoryEntry>(),
                sheetScoped: true,
                session,
                doc);
            var lastSealIsTip = EchoSheetScope.SealsForActiveSheet(session, doc)
                .Any(s => string.Equals(s.RecordId, tip, StringComparison.Ordinal));
            if (workingIds.Count > 0 && !lastSealIsTip)
            {
                byId.TryGetValue(tip, out var tipEntry);
                workingRow = new HistoryRow
                {
                    RecordId = tip,
                    Time = tipEntry?.Timestamp ?? "",
                    Label = workingIds.Count == 1
                        ? "Working (1 unsealed moment)"
                        : $"Working ({workingIds.Count} unsealed moments)",
                    Actor = tipEntry?.Actor ?? session.Actor ?? "rhino-user",
                    Kind = HistoryRowKind.Working,
                };
            }
        }

        if (workingRow is not null)
            rows.Add(workingRow);

        foreach (var chapter in chapters)
            rows.Add(chapter);

        if (rows.Count == 0)
        {
            rows.Add(new HistoryRow
            {
                RecordId = tip,
                Time = "",
                Label = "Working",
                Actor = "",
                Kind = HistoryRowKind.Working,
            });
        }

        // Background warm (Idle-sliced hidden cache). Prefetch pull still via LandWarmService.
        // Never warm Working / "(no Seals yet)" placeholders.
        var client = OooRhinoPlugin.Instance?.Client;
        var sealIds = rows
            .Where(r => r.Kind == HistoryRowKind.Seal && !string.IsNullOrWhiteSpace(r.RecordId))
            .Select(r => r.RecordId)
            .ToList();
        if (doc is not null && sealIds.Count > 0)
        {
            if (client is not null)
                LandWarmService.ScheduleSealTips(doc, session, client, sealIds);
            SealWarmQueue.EnqueueMany(doc, session, sealIds, SealWarmQueue.Priority.Background);
        }

        return rows;
    }

    private const int NestedMomentCap = 8;

    private static void AppendNestedMoments(
        List<HistoryRow> rows,
        IReadOnlyList<string> spanIds,
        Dictionary<string, HistoryEntry> byId,
        string? skipRecordId)
    {
        if (spanIds is null || spanIds.Count == 0) return;
        var ids = spanIds
            .Where(id => !string.IsNullOrEmpty(id)
                && (skipRecordId is null
                    || !string.Equals(id, skipRecordId, StringComparison.Ordinal)))
            .ToList();
        if (ids.Count > NestedMomentCap)
            ids = ids.Skip(ids.Count - NestedMomentCap).ToList();

        foreach (var id in ids)
        {
            byId.TryGetValue(id, out var entry);
            var label = entry?.Label;
            if (string.IsNullOrWhiteSpace(label)) label = id;
            rows.Add(new HistoryRow
            {
                RecordId = id,
                Time = entry?.Timestamp ?? "",
                Label = label!,
                Actor = entry?.Actor ?? "",
                Kind = HistoryRowKind.Moment,
                Nested = true,
            });
        }
    }

}



internal static class HistoryPanelHost

{

    private static readonly System.Collections.Generic.List<HistoryPanel> Panels = new();

    /// <summary>Min gap between full History reloads during modeling (GetHistory is sync + heavy).</summary>
    private static readonly TimeSpan RefreshMinGap = TimeSpan.FromSeconds(2.5);
    /// <summary>After capture flush: wait for modeling quiet before remote History reload.</summary>
    private static readonly TimeSpan FlushRefreshDelay = TimeSpan.FromSeconds(12);
    private static DateTime _lastRefreshUtc = DateTime.MinValue;
    private static System.Threading.Timer? _coalesceTimer;
    private static int _coalescePending;



    public static void Register(HistoryPanel panel) => Panels.Add(panel);



    public static void Unregister(HistoryPanel panel) => Panels.Remove(panel);

    /// <summary>Soft update chip at the top of every open Dood panel.</summary>
    public static void ShowUpdateBubble(string? message)
    {
        void Apply()
        {
            foreach (var p in Panels.ToList())
                p.ApplyUpdateBubble(message);
        }

        try { RhinoApp.InvokeOnUiThread(new Action(Apply)); }
        catch { Apply(); }
    }

    public static void RefreshAll()
    {
        // Coalesce: journal flush + Core sync + outbox used to RefreshAll 2-3x per Extrude.
        var now = DateTime.UtcNow;
        var since = now - _lastRefreshUtc;
        if (since < RefreshMinGap)
        {
            ScheduleCoalescedRefresh(RefreshMinGap - since);
            return;
        }

        RefreshAllNow();
    }

    /// <summary>Immediate History reload for session tests (not for EndCommand).</summary>
    public static void RefreshNowForSessionTest() => RefreshAllNow();

    /// <summary>
    /// After journal flush: defer remote History reload so Move/Extrude never block on
    /// Core GetHistory / Esi FetchMoments on the Rhino UI thread. Each new flush resets the quiet timer.
    /// </summary>
    public static void RefreshAfterCaptureFlush()
    {
        ScheduleCoalescedRefresh(FlushRefreshDelay);
    }

    private static void ScheduleCoalescedRefresh(TimeSpan delay)
    {
        System.Threading.Interlocked.Exchange(ref _coalescePending, 1);
        if (delay < TimeSpan.FromMilliseconds(100))
            delay = TimeSpan.FromMilliseconds(100);
        var delayMs = (int)Math.Max(100, delay.TotalMilliseconds);
        if (_coalesceTimer is null)
        {
            _coalesceTimer = new System.Threading.Timer(
                _ =>
                {
                    if (System.Threading.Interlocked.Exchange(ref _coalescePending, 0) == 0)
                        return;
                    RefreshAllNow();
                },
                null,
                delayMs,
                System.Threading.Timeout.Infinite);
        }
        else
        {
            _coalesceTimer.Change(delayMs, System.Threading.Timeout.Infinite);
        }
    }

    private static void RefreshAllNow()
    {
        _lastRefreshUtc = DateTime.UtcNow;
        System.Threading.Interlocked.Exchange(ref _coalescePending, 0);

        void Apply()
        {
            foreach (var p in Panels.ToList())
                p.DocumentChanged(0);
        }

        try
        {
            RhinoApp.InvokeOnUiThread(new Action(Apply));
        }
        catch
        {
            Apply();
        }
    }

    /// <summary>Show a newly created Seal on the Seals tab immediately (no manual Refresh).</summary>
    public static void NotifySealCreated(string recordId, string name)
    {
        void Apply()
        {
            if (Panels.Count == 0)
            {
                // Panel closed: keep command line quiet; Chronicle ready still reports Seal outcome.
                OooLog.Debug($"OOO: sealed \"{name}\" (open Doud to see Seals).");
                return;
            }

            foreach (var p in Panels.ToList())
                p.OnSealCreated(recordId, name);
        }

        try
        {
            RhinoApp.InvokeOnUiThread(new Action(Apply));
        }
        catch
        {
            Apply();
        }
    }

    /// <summary>Show a newly journaled Moment immediately; Core refresh stays deferred.</summary>
    public static void NotifyMomentCaptured(
        string projectId,
        string recordId,
        string? label,
        string? actor,
        string timestamp)
    {
        void Apply()
        {
            foreach (var p in Panels.ToList())
                p.OnMomentCaptured(projectId, recordId, label, actor, timestamp);
        }

        try
        {
            RhinoApp.InvokeOnUiThread(new Action(Apply));
        }
        catch
        {
            Apply();
        }
    }

    /// <summary>Update host-model dropdown + capability UI on all open panels (no history reload).</summary>
    public static void RefreshHostModelUi()
    {
        foreach (var p in Panels.ToList())
            p.RefreshHostModelUiOnly();
    }

    /// <summary>Run Fork from the command line (same as the Fork button).</summary>
    public static bool RunFork(RhinoDoc doc)
    {
        var serial = doc.RuntimeSerialNumber;
        foreach (var p in Panels.ToList())
        {
            if (p.MatchesDoc(serial))
            {
                p.RunForkFromCommand();
                return true;
            }
        }

        global::Rhino.UI.Panels.OpenPanel(HistoryPanel.PanelId);
        foreach (var p in Panels.ToList())
        {
            if (p.MatchesDoc(serial))
            {
                p.RunForkFromCommand();
                return true;
            }
        }

        return false;
    }

    /// <summary>Open History and focus the Seals/Moments Switcher for keyboard scrub.</summary>
    public static bool EnterSwitcher(RhinoDoc doc)
    {
        var serial = doc.RuntimeSerialNumber;
        global::Rhino.UI.Panels.OpenPanel(HistoryPanel.PanelId);
        foreach (var p in Panels.ToList())
        {
            if (!p.MatchesDoc(serial)) continue;
            p.EnterSwitcherMode(flash: true);
            return true;
        }
        // Panel may register on next idle after OpenPanel.
        try
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                foreach (var p in Panels.ToList())
                {
                    if (p.MatchesDoc(serial))
                        p.EnterSwitcherMode(flash: true);
                }
            }));
        }
        catch
        {
            // best-effort
        }
        return Panels.Any(p => p.MatchesDoc(serial));
    }

    public static void BeginCompare(RhinoDoc doc)
    {
        foreach (var p in Panels.ToList())
            p.BeginCompareFromHost();
        if (Panels.Count == 0)
        {
            var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
            session.CompareActive = true;
            session.CompareWorkingRecordId = session.TimelineHead ?? session.LandedRecordId;
            session.CompareWorkingLabel = session.LandedRecordLabel ?? "latest tip";
            session.CompareLookingRecordId = session.CompareWorkingRecordId;
            session.CompareLookingLabel = session.CompareWorkingLabel;
        }
    }

    public static void EndCompare(RhinoDoc doc)
    {
        foreach (var p in Panels.ToList())
            p.EndCompareFromHost(restoreWorking: true);
        if (Panels.Count == 0)
        {
            var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
            session.CompareActive = false;
            session.CompareWorkingRecordId = null;
            session.CompareWorkingLabel = null;
            session.CompareLookingRecordId = null;
            session.CompareLookingLabel = null;
        }
    }

}


