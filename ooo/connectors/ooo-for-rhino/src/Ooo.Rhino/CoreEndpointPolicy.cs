using System;

namespace Ooo.Rhino;

/// <summary>
/// Chooses the Core endpoint without allowing a saved Esi profile to hide an explicit
/// localhost development override.
/// </summary>
internal static class CoreEndpointPolicy
{
    internal const string DefaultLocalEndpoint = "http://127.0.0.1:8080";

    internal static string ResolveInitialEndpoint(string? oooApi, string? configuredCore)
    {
        if (HasExplicitLocalOverride(oooApi))
            return oooApi!.Trim().TrimEnd('/');

        if (!string.IsNullOrWhiteSpace(configuredCore))
            return configuredCore!.Trim().TrimEnd('/');

        if (!string.IsNullOrWhiteSpace(oooApi))
            return oooApi!.Trim().TrimEnd('/');

        return DefaultLocalEndpoint;
    }

    internal static bool HasExplicitLocalOverride(string? oooApi) =>
        !string.IsNullOrWhiteSpace(oooApi) && IsLoopback(oooApi);

    internal static bool AllowsLocalDevBypass(string? oooApi, bool esiConfigured)
    {
        if (HasExplicitLocalOverride(oooApi))
            return true;

        return !esiConfigured
            && (string.IsNullOrWhiteSpace(oooApi) || IsLoopback(oooApi));
    }

    internal static bool IsLoopback(string? endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint)
            || !Uri.TryCreate(endpoint!.Trim(), UriKind.Absolute, out var uri))
            return false;

        return uri!.IsLoopback
            && (uri.Scheme.Equals(Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase)
                || uri.Scheme.Equals(Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase));
    }

    internal static bool SelfTest()
    {
        const string local = "http://127.0.0.1:8080/";
        const string hosted = "https://ooo-esi-test.onrender.com/";

        return ResolveInitialEndpoint(local, hosted) == DefaultLocalEndpoint
            && ResolveInitialEndpoint(null, hosted) == hosted.TrimEnd('/')
            && ResolveInitialEndpoint(null, null) == DefaultLocalEndpoint
            && HasExplicitLocalOverride("http://localhost:8080")
            && HasExplicitLocalOverride("http://[::1]:8080")
            && !HasExplicitLocalOverride("file://localhost/tmp/ooo")
            && !HasExplicitLocalOverride(hosted)
            && AllowsLocalDevBypass(local, esiConfigured: true)
            && AllowsLocalDevBypass(null, esiConfigured: false)
            && !AllowsLocalDevBypass(hosted, esiConfigured: false);
    }
}
