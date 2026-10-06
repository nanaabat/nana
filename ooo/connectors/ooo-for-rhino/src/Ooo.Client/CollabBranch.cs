using System;
using System.Text.RegularExpressions;

namespace Ooo.Client;

/// <summary>
/// Shared Doud collab write lane. Same rules as new/esi/lib/ooo/doud-collab-branch.ts.
/// Owner/maintainer write main. Contributors write @handle on a stable tl_collab_ timeline.
/// </summary>
public static class CollabBranch
{
    public const string MainTimeline = "tl_main";
    public const string MainBranchName = "main";

    public static string NormalizeRole(string? raw)
    {
        var role = (raw ?? "").Trim().ToLowerInvariant();
        if (role is "owner" or "maintainer" or "contributor" or "reviewer" or "viewer")
            return role;
        return "none";
    }

    public static bool ShouldWriteMain(string? role)
    {
        if (string.IsNullOrWhiteSpace(role)) return true;
        var n = NormalizeRole(role);
        return n is "owner" or "maintainer";
    }

    public static bool CanWrite(string? role)
    {
        if (string.IsNullOrWhiteSpace(role)) return true;
        var n = NormalizeRole(role);
        return n is "owner" or "maintainer" or "contributor";
    }

    public static bool IsReadOnly(string? role)
    {
        var n = NormalizeRole(role);
        return n is "viewer" or "reviewer";
    }

    public static bool IsForeignVaultFailure(string? message)
    {
        var msg = message ?? "";
        return msg.IndexOf("Vault linked to another account", StringComparison.OrdinalIgnoreCase) >= 0
            || msg.IndexOf("not a member", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    public static string SanitizeHandle(string? raw)
    {
        var s = (raw ?? "").Trim().ToLowerInvariant();
        var at = s.IndexOf('@');
        if (at > 0) s = s.Substring(0, at);
        s = Regex.Replace(s, "[^a-z0-9._-]+", "-").Trim('-');
        if (s.Length > 32) s = s.Substring(0, 32).Trim('-');
        return string.IsNullOrEmpty(s) ? "member" : s;
    }

    public static string ActorHandle(string? actorHandle, string? userId, string? fallback, string? email = null)
    {
        if (!string.IsNullOrWhiteSpace(actorHandle))
            return SanitizeHandle(actorHandle);
        if (!string.IsNullOrWhiteSpace(email) && email.Contains("@"))
            return SanitizeHandle(email.Substring(0, email.IndexOf('@')));
        var id = (userId ?? "").Replace("-", "");
        if (id.Length >= 8)
            return "u" + id.Substring(0, 8).ToLowerInvariant();
        return SanitizeHandle(fallback);
    }

    public static string DisplayBranchName(string? timelineId, string? actorHandle = null)
    {
        if (string.IsNullOrWhiteSpace(timelineId) || timelineId == MainTimeline)
            return MainBranchName;
        if (IsPersonalTimeline(timelineId))
            return PersonalBranchName(actorHandle);
        return timelineId!;
    }

    public static string PersonalBranchName(string? handle) => "@" + SanitizeHandle(handle);

    public static string PersonalTimelineId(string? userId, string? handle)
    {
        var id = (userId ?? "").Trim().Replace("-", "").ToLowerInvariant();
        if (id.Length >= 8) return "tl_collab_" + id;
        return "tl_collab_" + SanitizeHandle(handle);
    }

    public static bool IsPersonalTimeline(string? timelineId) =>
        (timelineId ?? "").StartsWith("tl_collab_", StringComparison.Ordinal);

    public static string ResolveWriteTimeline(
        string? role,
        string? userId,
        string? handle,
        string? existingTimelineId)
    {
        if (IsReadOnly(role)
            || (!string.IsNullOrWhiteSpace(role) && NormalizeRole(role) == "none"))
            return MainTimeline;
        if (ShouldWriteMain(role))
            return MainTimeline;
        var mine = PersonalTimelineId(userId, handle);
        var existing = (existingTimelineId ?? "").Trim();
        if (existing == mine || IsPersonalTimeline(existing))
            return string.IsNullOrEmpty(existing) ? mine : existing;
        return mine;
    }
}
