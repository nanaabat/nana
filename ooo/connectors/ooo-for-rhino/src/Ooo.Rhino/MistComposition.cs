using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Mist composition helpers (ADR-015): shell + linked parts, namespaced canvas nodes, pool-first.
/// </summary>
public static class MistComposition
{
    public static string NamespaceNode(string partDocumentId, string nodeId)
    {
        if (string.IsNullOrWhiteSpace(partDocumentId)
            || string.Equals(partDocumentId, "primary", StringComparison.OrdinalIgnoreCase)
            || string.IsNullOrWhiteSpace(nodeId))
            return nodeId;
        if (nodeId.StartsWith("doc:", StringComparison.Ordinal))
            return nodeId;
        return $"doc:{partDocumentId.Trim()}:{nodeId}";
    }

    public static bool TrySplitNamespaced(string nodeId, out string? partDocumentId, out string localNodeId)
    {
        partDocumentId = null;
        localNodeId = nodeId;
        if (string.IsNullOrEmpty(nodeId) || !nodeId.StartsWith("doc:", StringComparison.Ordinal))
            return false;
        var rest = nodeId.Substring(4);
        var idx = rest.IndexOf(':');
        if (idx <= 0 || idx >= rest.Length - 1) return false;
        partDocumentId = rest.Substring(0, idx);
        localNodeId = rest.Substring(idx + 1);
        return true;
    }

    /// <summary>Node id for publish: namespace when editing a linked part off the shell.</summary>
    public static string PublishNodeId(DocumentSession session, string nodeId)
    {
        var active = session.MistActiveDocumentId ?? session.MistShellDocumentId ?? "primary";
        var shell = session.MistShellDocumentId ?? "primary";
        if (string.Equals(active, shell, StringComparison.OrdinalIgnoreCase))
            return nodeId;
        return NamespaceNode(active, nodeId);
    }

    public static string LinkPart(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        string partDocumentId,
        string? label)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        var part = (partDocumentId ?? "").Trim();
        if (part.Length == 0)
            return "Part document id required.";
        if (string.Equals(part, session.MistShellDocumentId, StringComparison.OrdinalIgnoreCase))
            return "Cannot link the shell to itself.";

        if (session.MistLinks.Any(l => string.Equals(l.PartDocumentId, part, StringComparison.OrdinalIgnoreCase)))
            return $"Already linked: {part}";

        var entry = new MistCompositionLink
        {
            PartDocumentId = part,
            Label = string.IsNullOrWhiteSpace(label) ? part : label!.Trim(),
            Visible = true,
        };
        session.MistLinks.Add(entry);

        // Durable-ish signal via presence tip label + canvas op when on canvas.
        if (session.MistLiveIsMutator
            && !string.IsNullOrEmpty(session.MistLiveSessionId)
            && !string.IsNullOrEmpty(session.MistLiveDocumentId))
        {
            try
            {
                var op = new MistOpDto
                {
                    UserId = session.Actor,
                    ClientClock = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                    NodeId = $"link:{part}",
                    Channel = "link.bind",
                    Payload = new Dictionary<string, object>
                    {
                        ["part_document_id"] = part,
                        ["label"] = entry.Label,
                        ["shell_document_id"] = session.MistShellDocumentId ?? "primary",
                    },
                };
                var resp = client.PostLiveOpsAsync(
                        session.ProjectId!,
                        session.MistLiveDocumentId!,
                        session.MistLiveSessionId!,
                        new[] { op })
                    .GetAwaiter().GetResult();
                if (resp.Ops is { Length: > 0 })
                    session.MistLiveLastSeq = resp.Ops.Max(o => o.Seq);
            }
            catch (Exception ex)
            {
                RhinoApp.WriteLine($"OOO Mist: link.bind publish soft-failed ({ex.Message})");
            }
        }

        try
        {
            client.PutCompositionAsync(
                    session.ProjectId!,
                    session.MistShellDocumentId ?? "primary",
                    session.MistLinks.Select(l => new MistCompositionLinkDto
                    {
                        PartDocumentId = l.PartDocumentId,
                        Label = l.Label,
                        Visible = l.Visible,
                    }).ToArray())
                .GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: composition put soft-failed ({ex.Message})");
        }

        EsiPlatformClient.EmitFireAndForget("mist.link_bind", new Dictionary<string, object>
        {
            ["part_document_id"] = part,
            ["vault_id"] = session.ProjectId!,
        });

        return $"Linked part '{entry.Label}' ({part}). Edit part: set active part, then canvas edits namespace.";
    }

    public static string SetActivePart(DocumentSession session, string? partDocumentId)
    {
        var part = string.IsNullOrWhiteSpace(partDocumentId)
            ? session.MistShellDocumentId
            : partDocumentId!.Trim();
        session.MistActiveDocumentId = part ?? "primary";
        return $"Editing document: {session.MistActiveDocumentId}"
               + (string.Equals(session.MistActiveDocumentId, session.MistShellDocumentId, StringComparison.OrdinalIgnoreCase)
                   ? " (shell)"
                   : " (linked part)");
    }

    public static string PullComposition(OooHttpClient client, DocumentSession session)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        try
        {
            var comp = client.GetCompositionAsync(
                    session.ProjectId!,
                    session.MistShellDocumentId ?? "primary")
                .GetAwaiter().GetResult();
            session.MistLinks.Clear();
            foreach (var link in comp.Links ?? Array.Empty<MistCompositionLinkDto>())
            {
                if (string.IsNullOrWhiteSpace(link.PartDocumentId)) continue;
                session.MistLinks.Add(new MistCompositionLink
                {
                    PartDocumentId = link.PartDocumentId,
                    Label = string.IsNullOrWhiteSpace(link.Label) ? link.PartDocumentId : link.Label,
                    Visible = link.Visible,
                });
            }
            return session.MistLinks.Count == 0
                ? "Composition: shell only (no linked parts)."
                : $"Composition: {session.MistLinks.Count} linked part(s) - "
                  + string.Join(", ", session.MistLinks.Select(l => l.Label));
        }
        catch (Exception ex)
        {
            return $"Composition pull failed: {ex.Message}";
        }
    }

    public static void ApplyLinkBindOp(DocumentSession session, MistOpDto op)
    {
        if (op.Payload is null) return;
        try
        {
            var json = System.Text.Json.JsonSerializer.Serialize(op.Payload);
            using var doc = System.Text.Json.JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (!root.TryGetProperty("part_document_id", out var partEl)) return;
            var part = partEl.GetString() ?? "";
            if (part.Length == 0) return;
            if (session.MistLinks.Any(l => string.Equals(l.PartDocumentId, part, StringComparison.OrdinalIgnoreCase)))
                return;
            var label = root.TryGetProperty("label", out var lab) ? lab.GetString() ?? part : part;
            session.MistLinks.Add(new MistCompositionLink
            {
                PartDocumentId = part,
                Label = label,
                Visible = true,
            });
            RhinoApp.WriteLine($"OOO Mist: teammate linked part '{label}' ({part})");
        }
        catch
        {
            // ignore malformed
        }
    }
}
