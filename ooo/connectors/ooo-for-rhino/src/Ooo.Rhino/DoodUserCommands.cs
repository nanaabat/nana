using System;
using System.Collections.Generic;

namespace Ooo.Rhino;

/// <summary>
/// Commands a person types or clicks. Engine names (OooSeal, OooConnect) stay hidden.
/// Capture must skip these so Seal / Land never become moments.
/// </summary>
internal static class DoodUserCommands
{
    internal static readonly HashSet<string> Names = new(StringComparer.OrdinalIgnoreCase)
    {
        "Dood",
        "DoodConnect",
        "DoodSeal",
        "DoodDisconnect",
        "DoodLand",
        "Seal",
        "Land",
        "Connect",
        "Disconnect",
        "Knife",
        "Zip",
        "Compare",
        "Fork",
        "AutoSeal",
        "Vaults",
        "Recover",
        "HistoryGo",
        "ShowHistory",
        "OooShowHistory",
        "OooConnect",
        "OooSeal",
        "OooDisconnect",
        "do",
        "dd",
        "StayOnMain",
        "StayOnParent",
        "BranchMerge",
        "Join",
        "BranchExplore",
        "MakeBranch",
        "OS",
        "OC",
        "OSH",
        "dc",
        "ds",
        "SessionTest",
        "DoodVersion",
        "dv",
        "DoodCheckUpdates",
        "dcU",
        "dcu",
        "DoodUpdate",
        "du",
    };

    internal static bool CapturesNothing(string? commandName) =>
        !string.IsNullOrWhiteSpace(commandName) && Names.Contains(commandName);
}
