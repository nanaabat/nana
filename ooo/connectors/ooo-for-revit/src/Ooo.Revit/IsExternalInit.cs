// Polyfill for init-only setters on the net48 Revit 2024 plugin.
#if NETFRAMEWORK
namespace System.Runtime.CompilerServices;

internal static class IsExternalInit
{
}
#endif
