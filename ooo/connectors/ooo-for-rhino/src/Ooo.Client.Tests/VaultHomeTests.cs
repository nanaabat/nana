using System;
using System.IO;
using System.Text.Json;
using Xunit;

namespace Ooo.Client.Tests;

public sealed class VaultHomeTests : IDisposable
{
    private readonly string _root;

    public VaultHomeTests()
    {
        _root = Path.Combine(Path.GetTempPath(), "ooo-vault-home-" + Guid.NewGuid().ToString("N"));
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

    [Fact]
    public void EnsureForFolder_creates_tv_vault_json_on_first_bind()
    {
        var result = VaultHome.EnsureForFolder(
            _root,
            "proj_test123",
            "https://ooo.example.com",
            esiProjectUrl: "https://tryesi.com/projects/abc",
            label: "Studio A");

        Assert.Equal(VaultHome.EnsureResult.Created, result);
        var path = VaultHome.ConfigPathForFolder(_root);
        Assert.NotNull(path);
        Assert.True(File.Exists(path));
        Assert.Contains(LocalVaultLayout.TvDirName, path!);
        Assert.DoesNotContain(LocalVaultLayout.LegacyOooDirName + Path.DirectorySeparatorChar, path!);

        Assert.True(VaultHome.TryLoadFolder(_root, out var home));
        Assert.Equal("proj_test123", home.VaultId);
        Assert.Equal("https://ooo.example.com", home.OooEndpoint);
        Assert.Equal("Studio A", home.Label);
        Assert.Equal("teros_tv", home.Product);
    }

    [Fact]
    public void TryLoadFolder_reads_legacy_ooo_vault_json()
    {
        var legacyDir = Path.Combine(_root, LocalVaultLayout.LegacyOooDirName);
        Directory.CreateDirectory(legacyDir);
        var legacyPath = Path.Combine(legacyDir, LocalVaultLayout.VaultJsonFileName);
        File.WriteAllText(legacyPath, """
            {
              "vault_id": "proj_legacy",
              "ooo_endpoint": "https://ooo.example.com",
              "label": "Old"
            }
            """);

        Assert.True(VaultHome.TryLoadFolder(_root, out var home));
        Assert.Equal("proj_legacy", home.VaultId);

        // Same vault: migrate write onto .tv
        var result = VaultHome.EnsureForFolder(
            _root, "proj_legacy", "https://ooo.example.com", label: "Old");
        Assert.Equal(VaultHome.EnsureResult.Created, result);
        Assert.True(File.Exists(LocalVaultLayout.TvVaultJsonPath(_root)));
    }

    [Fact]
    public void EnsureForFolder_skips_when_folder_owned_by_other_vault()
    {
        VaultHome.EnsureForFolder(_root, "proj_first", "https://a.example");

        var result = VaultHome.EnsureForFolder(_root, "proj_second", "https://b.example");

        Assert.Equal(VaultHome.EnsureResult.SkippedConflict, result);
        Assert.True(VaultHome.TryLoadFolder(_root, out var home));
        Assert.Equal("proj_first", home.VaultId);
    }

    [Fact]
    public void EnsureForFolder_updates_label_when_same_vault()
    {
        VaultHome.EnsureForFolder(_root, "proj_same", "https://a.example", label: "Old");

        var result = VaultHome.EnsureForFolder(
            _root, "proj_same", "https://a.example", label: "Renamed");

        Assert.Equal(VaultHome.EnsureResult.UpdatedLabel, result);
        Assert.True(VaultHome.TryLoadFolder(_root, out var home));
        Assert.Equal("Renamed", home.Label);
    }

    [Fact]
    public void ConfigPathNearDocument_resolves_beside_saved_file_under_tv()
    {
        var doc = Path.Combine(_root, "LAND.3dm");
        var path = VaultHome.ConfigPathNearDocument(doc);
        Assert.Equal(Path.Combine(_root, LocalVaultLayout.TvDirName, LocalVaultLayout.VaultJsonFileName), path);
    }

    [Fact]
    public void GosBind_EnsureForFolder_writes_gos_config()
    {
        var result = GosBind.EnsureForFolder(
            _root, "proj_gos", oooEndpoint: "https://ooo.example.com");

        Assert.Equal(GosBind.EnsureResult.Created, result);
        Assert.True(File.Exists(LocalVaultLayout.GosConfigPath(_root)));
        Assert.True(GosBind.TryLoadFolder(_root, out var bind));
        Assert.Equal("proj_gos", bind.VaultId);
        Assert.Equal("gos_core", bind.Product);
    }

    [Fact]
    public void IsLooseUserFolder_detects_desktop_name()
    {
        var desktopish = Path.Combine(_root, "Desktop");
        Directory.CreateDirectory(desktopish);
        Assert.True(LocalVaultLayout.IsLooseUserFolder(desktopish));
        Assert.False(LocalVaultLayout.IsLooseUserFolder(Path.Combine(_root, "Banana-Chair")));
    }
}
