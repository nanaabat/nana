using System;
using System.IO;
using System.Text;
using Xunit;

namespace Ooo.Client.Tests;

/// <summary>
/// Power loss after a Dood session write left ~/.esi/config.json and
/// profiles/tryesi.json zero-filled (same length, all NULs). Dood then ran signed
/// out, every Rhino command stayed local, and the MEU meter read 0.
/// </summary>
public sealed class DurableConfigFileTests : IDisposable
{
    private readonly string _root;

    public DurableConfigFileTests()
    {
        _root = Path.Combine(Path.GetTempPath(), "ooo-durable-config-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(_root);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_root))
                Directory.Delete(_root, recursive: true);
        }
        catch
        {
            // best-effort cleanup
        }
    }

    private string P(string name) => Path.Combine(_root, name);

    private static bool LooksLikeJson(string text) => text.TrimStart().StartsWith("{", StringComparison.Ordinal);

    [Fact]
    public void Write_then_read_returns_contents_and_mirrors_bak()
    {
        var path = P("config.json");
        DurableConfigFile.WriteUtf8(path, "{\"appUrl\":\"https://tryesi.com\"}");

        Assert.Equal("{\"appUrl\":\"https://tryesi.com\"}", DurableConfigFile.ReadWithBackup(path, LooksLikeJson));
        Assert.Equal("{\"appUrl\":\"https://tryesi.com\"}", File.ReadAllText(DurableConfigFile.BackupPath(path)));
        Assert.Empty(Directory.GetFiles(_root, "*.tmp"));
    }

    [Fact]
    public void Second_write_moves_bak_to_the_new_session()
    {
        var path = P("config.json");
        DurableConfigFile.WriteUtf8(path, "{\"v\":1}");
        DurableConfigFile.WriteUtf8(path, "{\"v\":2}");

        Assert.Equal("{\"v\":2}", File.ReadAllText(path));
        Assert.Equal("{\"v\":2}", File.ReadAllText(DurableConfigFile.BackupPath(path)));
    }

    [Fact]
    public void Zero_filled_primary_heals_from_bak()
    {
        var path = P("tryesi.json");
        const string session = "{\"appUrl\":\"https://tryesi.com\",\"deviceLeaseToken\":\"lease\"}";
        DurableConfigFile.WriteUtf8(path, "{\"appUrl\":\"https://tryesi.com\"}");
        DurableConfigFile.WriteUtf8(path, session);

        // Simulate the NTFS torn write: same length, all NULs.
        File.WriteAllBytes(path, new byte[Encoding.UTF8.GetByteCount(session)]);
        Assert.Null(DurableConfigFile.ReadValidText(path));

        var healed = DurableConfigFile.ReadWithBackup(path, LooksLikeJson);
        Assert.Equal(session, healed);
        Assert.Equal(session, File.ReadAllText(path));
    }

    [Fact]
    public void Zero_filled_primary_without_bak_reads_null()
    {
        var path = P("config.json");
        File.WriteAllBytes(path, new byte[305]);

        Assert.Null(DurableConfigFile.ReadWithBackup(path, LooksLikeJson));
    }

    [Fact]
    public void Invalid_primary_falls_back_to_bak_when_validator_rejects_it()
    {
        var path = P("config.json");
        DurableConfigFile.WriteUtf8(path, "{\"v\":1}");
        DurableConfigFile.WriteUtf8(path, "{\"v\":2}");
        File.WriteAllText(path, "not json at all");

        Assert.Equal("{\"v\":2}", DurableConfigFile.ReadWithBackup(path, LooksLikeJson));
        Assert.Equal("{\"v\":2}", File.ReadAllText(path));
    }

    [Fact]
    public void Missing_file_reads_null()
    {
        Assert.Null(DurableConfigFile.ReadWithBackup(P("nope.json"), LooksLikeJson));
        Assert.Null(DurableConfigFile.ReadWithBackup(null, LooksLikeJson));
    }
}
