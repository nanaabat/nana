using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// The .3dm's own, traceable OOO identity — written into the document's user-text (RhinoDoc.Strings)
/// so it travels WITH the file across moves, copies, and renames, even if the sidecar .ooo/ folder is
/// lost. This is the file's "IP address": it guarantees a document keeps its own project and never
/// inherits another file's history.
///
/// Isolation rule: the identity lives in three independent places, checked in priority order —
///   1. embedded doc-string (this) — authoritative, travels with the file;
///   2. per-file sidecar anchor (.ooo/&lt;name&gt;.json) — path-validated;
///   3. recovery journal — for files that were never saved (crash → Untitled).
/// A global override (OOO_PROJECT_ID) is only a last-resort fallback and never replaces 1–3.
/// </summary>
internal static class OooDocumentIdentity
{
    private const string Section = "OOO";
    private const string KeyVaultId = "vault_id";
    private const string KeyEndpoint = "ooo_endpoint";
    private const string KeyDocUid = "doc_uid";
    private const string KeyBoundPath = "bound_path";

    internal static bool TryGetVaultId(RhinoDoc doc, out string vaultId)
    {
        vaultId = doc.Strings.GetValue(Section, KeyVaultId) ?? "";
        return !string.IsNullOrWhiteSpace(vaultId);
    }

    internal static string? GetEndpoint(RhinoDoc doc)
    {
        var ep = doc.Strings.GetValue(Section, KeyEndpoint);
        return string.IsNullOrWhiteSpace(ep) ? null : ep;
    }

    /// <summary>Stable per-document id, minted once. Used to correlate recovery-journal entries.</summary>
    internal static string EnsureDocUid(RhinoDoc doc)
    {
        var existing = doc.Strings.GetValue(Section, KeyDocUid);
        if (!string.IsNullOrWhiteSpace(existing)) return existing;

        var uid = "docuid_" + Guid.NewGuid().ToString("N");
        doc.Strings.SetString(Section, KeyDocUid, uid);
        return uid;
    }

    internal static string? GetDocUid(RhinoDoc doc)
    {
        var uid = doc.Strings.GetValue(Section, KeyDocUid);
        return string.IsNullOrWhiteSpace(uid) ? null : uid;
    }

    /// <summary>Mint a brand-new doc uid, discarding any prior one. Used when a Save-As creates a new file.</summary>
    internal static string ResetDocUid(RhinoDoc doc)
    {
        var uid = "docuid_" + Guid.NewGuid().ToString("N");
        doc.Strings.SetString(Section, KeyDocUid, uid);
        return uid;
    }

    /// <summary>
    /// The file path this embedded identity was last bound to. If it differs from the document's current
    /// path AND that path still exists, the file was Save-As'd/copied from another OOO .3dm and must NOT
    /// inherit its history.
    /// </summary>
    internal static string? GetBoundPath(RhinoDoc doc)
    {
        var p = doc.Strings.GetValue(Section, KeyBoundPath);
        return string.IsNullOrWhiteSpace(p) ? null : p;
    }

    /// <summary>
    /// Stamp the document with its OOO identity. This marks the doc modified, so only call it from an
    /// explicit user action (Connect (dc) / first save / Save-As fork) — never from auto-connect — to avoid
    /// surprise dirty flags. The strings persist on the next save and from then on travel with the file.
    /// </summary>
    internal static void Stamp(RhinoDoc doc, string vaultId, string endpoint, string? boundPath = null)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return;
        doc.Strings.SetString(Section, KeyVaultId, vaultId);
        if (!string.IsNullOrWhiteSpace(endpoint))
            doc.Strings.SetString(Section, KeyEndpoint, endpoint);
        if (!string.IsNullOrWhiteSpace(boundPath))
            doc.Strings.SetString(Section, KeyBoundPath, boundPath);
        EnsureDocUid(doc);
    }
}
