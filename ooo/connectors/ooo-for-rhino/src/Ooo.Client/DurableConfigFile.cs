using System;
using System.IO;
using System.Text;

namespace Ooo.Client;

/// <summary>
/// Crash-safe small JSON files (~/.esi/config.json, profiles/*.json).
///
/// A hard power-off after a write can leave NTFS with the new file length but
/// no data: same byte count, all NULs. That wiped the Dood session (device lease
/// + refresh token) mid-session, so every later Rhino command journaled locally
/// and nothing reached Esi. Every write here flushes to disk and keeps the last
/// good bytes in <c>{path}.bak</c>; reads heal the primary from that backup.
/// </summary>
public static class DurableConfigFile
{
    private static readonly UTF8Encoding Utf8NoBom = new(encoderShouldEmitUTF8Identifier: false);

    public static string BackupPath(string path) => path + ".bak";

    /// <summary>
    /// Write <paramref name="contents"/> durably, then mirror it to .bak.
    /// While the primary is being rewritten the .bak still holds the previous good
    /// session, so a crash in that window heals to the last write instead of signing out.
    /// </summary>
    public static void WriteUtf8(string path, string contents)
    {
        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir))
            Directory.CreateDirectory(dir);

        var bytes = Utf8NoBom.GetBytes(contents ?? "");
        var tmp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            WriteFlushed(tmp, bytes);
            // File.Replace (Win32 ReplaceFile) has zero-filled the target on this PC.
            // Copy then FlushFileBuffers so the destination data is on the platter
            // before we return; a crash now leaves either old bytes or new bytes.
            File.Copy(tmp, path, overwrite: true);
            FlushToDisk(path);
        }
        finally
        {
            try { File.Delete(tmp); } catch { /* ignore */ }
        }

        if (bytes.Length < 2) return;
        try
        {
            WriteFlushed(BackupPath(path), bytes);
        }
        catch
        {
            // Backup is best effort; the primary is already durable.
        }
    }

    /// <summary>
    /// File text when the file exists, is not empty, and is not a zero-filled torn write.
    /// Null otherwise. Never throws.
    /// </summary>
    public static string? ReadValidText(string? path)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return null;
            if (new FileInfo(path).Length < 2) return null;
            var text = File.ReadAllText(path);
            if (string.IsNullOrWhiteSpace(text) || IsAllNul(text)) return null;
            return text;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Read the primary file. When it is missing, zero-filled, or rejected by
    /// <paramref name="isValid"/>, fall back to .bak and rewrite the primary from it.
    /// Returns null when neither copy is usable.
    /// </summary>
    public static string? ReadWithBackup(string? path, Func<string, bool> isValid)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;

        var primary = ReadValidText(path);
        if (primary is not null && SafeIsValid(isValid, primary)) return primary;

        var backup = ReadValidText(BackupPath(path!));
        if (backup is null || !SafeIsValid(isValid, backup)) return null;

        try
        {
            WriteUtf8(path!, backup);
        }
        catch
        {
            // Healing the primary is best effort; the backup text is still good.
        }
        return backup;
    }

    private static bool SafeIsValid(Func<string, bool> isValid, string text)
    {
        try
        {
            return isValid(text);
        }
        catch
        {
            return false;
        }
    }

    private static void WriteFlushed(string path, byte[] bytes)
    {
        using var fs = new FileStream(
            path,
            FileMode.Create,
            FileAccess.Write,
            FileShare.None,
            4096,
            FileOptions.WriteThrough);
        fs.Write(bytes, 0, bytes.Length);
        fs.Flush(true);
    }

    private static void FlushToDisk(string path)
    {
        try
        {
            using var fs = new FileStream(path, FileMode.Open, FileAccess.ReadWrite, FileShare.None);
            fs.Flush(true);
        }
        catch
        {
            // Copy already succeeded; flush is a durability bonus.
        }
    }

    private static bool IsAllNul(string text)
    {
        for (var i = 0; i < text.Length; i++)
        {
            if (text[i] != '\0') return false;
        }
        return text.Length > 0;
    }
}
