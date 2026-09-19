using Xunit;

namespace Ooo.Client.Tests;

/// <summary>
/// Industry bar: after Dood first-link, the AWS device lease is enough for CAD→Esi
/// (moments, Seals, tip CAD). Callers must use HasCadAuth, not AccessToken alone.
/// </summary>
public sealed class CadAuthContractTests
{
    [Fact]
    public void HasCadAuth_matches_token_or_lease()
    {
        var expected = !string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken)
            || EsiPlatformClient.HasDeviceLease;
        Assert.Equal(expected, EsiPlatformClient.HasCadAuth);
    }
}
