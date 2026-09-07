using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace Ooo.Client.Tests;

public sealed class EsiViewportOutboxTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "ooo-viewport-test-" + Guid.NewGuid().ToString("N"));
    private const string Host = "https://tryesi.com";
    private EsiViewportOutbox Open() => new EsiViewportOutbox(_root);

    [Fact]
    public async Task Moment_uploads_without_seal_and_survives_failure_and_restart()
    {
        var queue = Open();
        queue.Enqueue(Host, "vault", "project", "moment", new byte[] { 1, 2, 3 });
        await queue.FlushAsync(Host, (_, __) => throw new IOException("503 storage unavailable"), (_, id) => id);
        Assert.Empty(Open().PeekReady(Host, DateTime.UtcNow));
        var pending = Assert.Single(Open().PeekReady(Host, DateTime.UtcNow.AddHours(1)));
        Assert.Equal(1, pending.Attempts);
        Assert.Contains("503", pending.LastError);
        Assert.Equal(new byte[] { 1, 2, 3 }, pending.Png);
        // Make the persisted retry due without sleeping.
        queue.Failed(pending, "503", DateTime.UtcNow.AddHours(-1));
        var uploads = 0;
        await Open().FlushAsync(Host, (item, id) =>
        {
            Assert.Equal("moment", id);
            Assert.Equal("witness", item.Role);
            Assert.Equal(new byte[] { 1, 2, 3 }, item.Png);
            uploads++;
            return Task.CompletedTask;
        }, (_, id) => id);
        Assert.Equal(1, uploads);
        Assert.Empty(Open().PeekReady(Host, DateTime.MaxValue));
    }

    [Fact]
    public async Task Moment_and_seal_on_same_record_deliver_independently()
    {
        var queue = Open();
        queue.Enqueue(Host, "vault", "project", "record", new byte[] { 1 }, role: "witness");
        queue.Enqueue(Host, "vault", "project", "record", new byte[] { 2 }, role: "studio");
        await queue.FlushAsync(Host, (item, _) => item.Role == "studio"
            ? throw new IOException("storage unavailable") : Task.CompletedTask, (_, id) => id);
        var pending = Assert.Single(Open().PeekReady(Host, DateTime.MaxValue));
        Assert.Equal("studio", pending.Role);
        Assert.Equal(new byte[] { 2 }, pending.Png);
    }

    [Fact]
    public async Task Retry_resolves_latest_record_id_and_does_not_mix_hosts()
    {
        var queue = Open();
        queue.Enqueue(Host, "vault", "project", "local", new byte[] { 1 });
        queue.Enqueue("https://esi-test.vercel.app", "vault", "project", "local", new byte[] { 2 });
        await queue.FlushAsync(Host, (item, id) =>
        {
            Assert.Equal("server", id);
            Assert.Equal(new byte[] { 1 }, item.Png);
            return Task.CompletedTask;
        }, (vault, id) => vault == "vault" && id == "local" ? "server" : id);
        Assert.Single(Open().PeekReady("https://esi-test.vercel.app", DateTime.MaxValue));
        Assert.Empty(Open().PeekReady(Host, DateTime.MaxValue));
    }

    [Fact]
    public void Old_success_or_failure_cannot_remove_or_delay_new_capture()
    {
        var queue = Open();
        queue.Enqueue(Host, "vault", "project", "record", new byte[] { 1 });
        var old = Assert.Single(queue.PeekReady(Host, DateTime.MaxValue));
        Open().Enqueue(Host, "vault", "project", "record", new byte[] { 2 });
        queue.Complete(old);
        queue.Failed(old, "late failure", DateTime.UtcNow);
        var latest = Assert.Single(Open().PeekReady(Host, DateTime.UtcNow));
        Assert.Equal(new byte[] { 2 }, latest.Png);
        Assert.Equal(0, latest.Attempts);
    }

    [Fact]
    public async Task Concurrent_writes_keep_both_roles_and_valid_files()
    {
        await Task.WhenAll(Enumerable.Range(0, 30).Select(i => Task.Run(() =>
            Open().Enqueue(Host, "vault", "project", "record", new byte[] { (byte)i },
                role: i % 2 == 0 ? "studio" : "witness"))));
        Assert.Equal(2, Open().PeekReady(Host, DateTime.MaxValue).Count);
        Assert.Empty(Directory.EnumerateFiles(_root, "*.tmp"));
    }

    [Fact]
    public void Corrupt_entry_does_not_block_other_images()
    {
        var queue = Open();
        queue.Enqueue(Host, "vault", "project", "record", new byte[] { 1 });
        File.WriteAllText(Path.Combine(_root, "damaged.json"), "{");
        Assert.Single(queue.PeekReady(Host, DateTime.MaxValue));
        Assert.True(File.Exists(Path.Combine(_root, "damaged.json")));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, true);
    }
}
