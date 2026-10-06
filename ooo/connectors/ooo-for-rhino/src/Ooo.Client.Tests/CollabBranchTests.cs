using Ooo.Client;
using Xunit;

namespace Ooo.Client.Tests;

public sealed class CollabBranchTests
{
    [Fact]
    public void Contributor_reuses_the_same_timeline()
    {
        const string userId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
        var first = CollabBranch.ResolveWriteTimeline("contributor", userId, "alex", null);
        var second = CollabBranch.ResolveWriteTimeline("contributor", userId, "alex", first);
        Assert.Equal(first, second);
        Assert.StartsWith("tl_collab_", first);
        Assert.Equal("@alex", CollabBranch.PersonalBranchName("Alex"));
        Assert.False(CollabBranch.ShouldWriteMain("contributor"));
        Assert.True(CollabBranch.CanWrite("contributor"));
        Assert.True(CollabBranch.IsReadOnly("viewer"));
        Assert.True(CollabBranch.IsForeignVaultFailure("Vault linked to another account"));
    }

    [Fact]
    public void Owner_stays_on_main()
    {
        Assert.Equal("tl_main", CollabBranch.ResolveWriteTimeline("owner", "id", "nana", "tl_collab_x"));
        Assert.True(CollabBranch.ShouldWriteMain(null));
    }

    [Fact]
    public void Explicit_none_is_read_only_main()
    {
        Assert.Equal("tl_main", CollabBranch.ResolveWriteTimeline("none", "id", "alex", null));
        Assert.False(CollabBranch.CanWrite("none"));
        Assert.Equal("@alex", CollabBranch.DisplayBranchName("tl_collab_aaaaaaaa", "alex"));
    }
}
