using System;

namespace Ooo.Rhino;

/// <summary>
/// The firewall between OOO's self-testing/learning experiments and real user history. Sandbox
/// projects use a reserved id prefix; live documents are never allowed to bind to them, and the
/// self-test harness only ever writes to this namespace. This is how OOO can "try ideas on itself"
/// without any risk of polluting the user's main timeline.
/// </summary>
internal static class SandboxGuard
{
    internal const string Prefix = "sandbox_";

    internal static bool IsSandbox(string? projectId) =>
        !string.IsNullOrEmpty(projectId)
        && projectId!.StartsWith(Prefix, StringComparison.Ordinal);

    internal static string NewSandboxId() => Prefix + Guid.NewGuid().ToString("N");
}
