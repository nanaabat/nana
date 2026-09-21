using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// MVP 1C — read and apply an object's appearance (display color + material) so Land can restore
/// not just where/what an object is, but how it looked. Each property is stored as a JSON literal in
/// the OOO record's material delta and round-trips through the Core's <c>appearance.properties</c> map.
/// Kept deliberately small and command-agnostic: we observe attributes, never the command that changed them.
/// </summary>
public static class AppearanceState
{
    public const string Color = "color";
    public const string ColorSource = "color_source";
    public const string MaterialIndex = "material_index";
    public const string MaterialSource = "material_source";
    public const string Layer = "layer";
    public const string UserTextPrefix = "user_text:";

    private static readonly string[] AttributeKeys = { ColorSource, MaterialIndex, MaterialSource, Color, Layer };

    /// <summary>
    /// Snapshot the appearance-relevant attributes of an object as property -> JSON literal
    /// (e.g. <c>"color" -> "\"#ff0000\""</c>). Used to diff observed state before/after any change —
    /// the layer is stored by stable GUID so layer-driven color/material follows the object on Land.
    /// MEMORY #7: also captures Rhino user-text key/value pairs as <c>user_text:{key}</c>.
    /// </summary>
    public static Dictionary<string, string> Snapshot(RhinoObject obj)
    {
        var attrs = obj.Attributes;
        var snapshot = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            [Color] = JsonString(ToHex(attrs.ObjectColor)),
            [ColorSource] = JsonString(attrs.ColorSource.ToString()),
            [MaterialIndex] = attrs.MaterialIndex.ToString(System.Globalization.CultureInfo.InvariantCulture),
            [MaterialSource] = JsonString(attrs.MaterialSource.ToString()),
        };

        var doc = obj.Document;
        if (doc is not null && attrs.LayerIndex >= 0 && attrs.LayerIndex < doc.Layers.Count)
            snapshot[Layer] = JsonString(doc.Layers[attrs.LayerIndex].Id.ToString());

        // MEMORY #7 — attribute-only channel includes user strings.
        try
        {
            var keys = attrs.GetUserStrings();
            if (keys is not null)
            {
                foreach (var key in keys.AllKeys ?? Array.Empty<string>())
                {
                    if (string.IsNullOrWhiteSpace(key)) continue;
                    // Skip OOO-internal keys so we don't echo our own stamps into the timeline.
                    if (key.StartsWith("ooo_", StringComparison.OrdinalIgnoreCase)
                        || key.StartsWith("OOO", StringComparison.Ordinal))
                        continue;
                    var val = attrs.GetUserString(key) ?? "";
                    snapshot[UserTextPrefix + key] = JsonString(val);
                }
            }
        }
        catch
        {
            // best-effort
        }

        return snapshot;
    }

    /// <summary>Properties whose JSON literal differs between two snapshots, as material change payloads.</summary>
    public static List<RecordBuilder.MaterialChangePayload> Diff(
        string nodeId,
        IReadOnlyDictionary<string, string> before,
        IReadOnlyDictionary<string, string> after)
    {
        var changes = new List<RecordBuilder.MaterialChangePayload>();
        foreach (var kvp in after)
        {
            var prop = kvp.Key;
            var newJson = kvp.Value;
            var oldJson = before.TryGetValue(prop, out var prev) ? prev : "null";
            if (!string.Equals(oldJson, newJson, StringComparison.Ordinal))
                changes.Add(new RecordBuilder.MaterialChangePayload(nodeId, prop, oldJson, newJson));
        }
        return changes;
    }

    /// <summary>
    /// Apply appearance properties (as stored in the Core configuration) onto an object's attributes.
    /// Returns true if anything actually changed. Unknown/malformed properties are ignored — appearance
    /// is best-effort and must never block a Land.
    /// </summary>
    public static bool Apply(RhinoDoc doc, RhinoObject obj, IReadOnlyDictionary<string, JsonElement> properties) =>
        ApplyAtRecord(doc, obj, properties, baseline: null);

    /// <summary>
    /// Authoritative appearance restore for time travel. When <paramref name="landMode"/> is true, cosmetic
    /// properties (color/material) come ONLY from <paramref name="config"/> (the timeline at this record).
    /// Missing cosmetics revert to Rhino pre-appearance defaults (ByLayer, no override) — never session
    /// baseline, which can be poisoned after scrubbing forward to a later colored state.
    /// </summary>
    public static bool ApplyAtRecord(
        RhinoDoc doc,
        RhinoObject obj,
        IReadOnlyDictionary<string, JsonElement> config,
        IReadOnlyDictionary<string, string>? baseline,
        bool landMode = false)
    {
        config ??= new Dictionary<string, JsonElement>();
        baseline ??= NeutralBaseline();
        var attrs = obj.Attributes.Duplicate();
        var changed = false;

        foreach (var key in AttributeKeys)
        {
            if (TryGetConfigValue(config, key, out var fromConfig))
            {
                ApplyPropertyValue(doc, attrs, key, fromConfig, ref changed);
                continue;
            }

            if (landMode && IsCosmeticKey(key))
            {
                ApplyPreAppearanceDefault(doc, obj, attrs, key, ref changed);
                continue;
            }

            if (TryResolveProperty(config, baseline, key, out var value))
                ApplyPropertyValue(doc, attrs, key, value, ref changed);
        }

        // MEMORY #7 — restore user-text keys from timeline config (and clear extras in landMode).
        ApplyUserTextFromConfig(attrs, config, landMode, ref changed);

        if (changed)
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);

        return changed;
    }

    private static void ApplyUserTextFromConfig(
        ObjectAttributes attrs,
        IReadOnlyDictionary<string, JsonElement> config,
        bool landMode,
        ref bool changed)
    {
        var desired = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var kvp in config)
        {
            if (!kvp.Key.StartsWith(UserTextPrefix, StringComparison.Ordinal)) continue;
            var userKey = kvp.Key.Substring(UserTextPrefix.Length);
            if (string.IsNullOrWhiteSpace(userKey)) continue;

            if (kvp.Value.ValueKind == JsonValueKind.Null)
            {
                if (!landMode)
                {
                    try
                    {
                        if (!string.IsNullOrEmpty(attrs.GetUserString(userKey)))
                        {
                            attrs.SetUserString(userKey, null);
                            changed = true;
                        }
                    }
                    catch { /* ignore */ }
                }
                continue;
            }

            if (TryGetConfigValue(config, kvp.Key, out var text))
                desired[userKey] = text;
            else if (kvp.Value.ValueKind == JsonValueKind.String)
                desired[userKey] = kvp.Value.GetString() ?? "";
        }

        try
        {
            var existing = attrs.GetUserStrings();
            var existingKeys = existing?.AllKeys ?? Array.Empty<string>();

            if (landMode)
            {
                foreach (var key in existingKeys)
                {
                    if (string.IsNullOrWhiteSpace(key)) continue;
                    if (key.StartsWith("ooo_", StringComparison.OrdinalIgnoreCase)
                        || key.StartsWith("OOO", StringComparison.Ordinal))
                        continue;
                    if (!desired.ContainsKey(key))
                    {
                        attrs.SetUserString(key, null);
                        changed = true;
                    }
                }
            }

            foreach (var kvp in desired)
            {
                var cur = attrs.GetUserString(kvp.Key) ?? "";
                if (string.Equals(cur, kvp.Value, StringComparison.Ordinal)) continue;
                attrs.SetUserString(kvp.Key, kvp.Value);
                changed = true;
            }
        }
        catch
        {
            // best-effort
        }
    }

    /// <summary>Baseline snapshot for a node at a timeline record (connect-time seeding).</summary>
    public static Dictionary<string, string> BaselineFromConfig(
        IReadOnlyDictionary<string, JsonElement> config,
        Guid? layerId = null)
    {
        var baseline = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var key in AttributeKeys)
        {
            if (TryGetConfigValue(config, key, out var value))
                baseline[key] = JsonString(value);
        }

        if (layerId is not null && !baseline.ContainsKey(Layer))
            baseline[Layer] = JsonString(layerId.Value.ToString());

        EnsurePreAppearanceCosmetics(baseline);
        return baseline;
    }

    /// <summary>Default appearance before any timeline appearance record (ByLayer, no material override).</summary>
    public static Dictionary<string, string> PreAppearanceBaseline(RhinoDoc doc, RhinoObject obj)
    {
        var baseline = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            [ColorSource] = JsonString(ObjectColorSource.ColorFromLayer.ToString()),
            [MaterialIndex] = "-1",
            [MaterialSource] = JsonString(ObjectMaterialSource.MaterialFromLayer.ToString()),
        };

        if (obj.Attributes.LayerIndex >= 0 && obj.Attributes.LayerIndex < doc.Layers.Count)
            baseline[Layer] = JsonString(doc.Layers[obj.Attributes.LayerIndex].Id.ToString());

        return baseline;
    }

    private static void EnsurePreAppearanceCosmetics(Dictionary<string, string> baseline)
    {
        if (!baseline.ContainsKey(ColorSource))
            baseline[ColorSource] = JsonString(ObjectColorSource.ColorFromLayer.ToString());
        if (!baseline.ContainsKey(MaterialIndex))
            baseline[MaterialIndex] = "-1";
        if (!baseline.ContainsKey(MaterialSource))
            baseline[MaterialSource] = JsonString(ObjectMaterialSource.MaterialFromLayer.ToString());
    }

    private static bool IsCosmeticKey(string key) =>
        key is Color or ColorSource or MaterialIndex or MaterialSource;

    private static bool TryGetConfigValue(
        IReadOnlyDictionary<string, JsonElement> config,
        string key,
        out string value)
    {
        value = "";
        if (!config.TryGetValue(key, out var el)) return false;

        if (el.ValueKind == JsonValueKind.String)
        {
            value = el.GetString() ?? "";
            return value.Length > 0;
        }

        if (el.ValueKind == JsonValueKind.Number && el.TryGetInt32(out var n))
        {
            value = n.ToString(System.Globalization.CultureInfo.InvariantCulture);
            return true;
        }

        return false;
    }

    private static void ApplyPreAppearanceDefault(
        RhinoDoc doc,
        RhinoObject obj,
        ObjectAttributes attrs,
        string key,
        ref bool changed)
    {
        switch (key)
        {
            case ColorSource when attrs.ColorSource != ObjectColorSource.ColorFromLayer:
                attrs.ColorSource = ObjectColorSource.ColorFromLayer;
                changed = true;
                break;
            case MaterialIndex when attrs.MaterialIndex != -1:
                attrs.MaterialIndex = -1;
                changed = true;
                break;
            case MaterialSource when attrs.MaterialSource != ObjectMaterialSource.MaterialFromLayer:
                attrs.MaterialSource = ObjectMaterialSource.MaterialFromLayer;
                changed = true;
                break;
            case Color:
                if (obj.Attributes.LayerIndex >= 0 && obj.Attributes.LayerIndex < doc.Layers.Count)
                {
                    var layerColor = doc.Layers[obj.Attributes.LayerIndex].Color;
                    if (attrs.ObjectColor.ToArgb() != layerColor.ToArgb())
                    {
                        attrs.ObjectColor = layerColor;
                        changed = true;
                    }
                }
                break;
        }
    }

    private static void ApplyPropertyValue(
        RhinoDoc doc,
        ObjectAttributes attrs,
        string key,
        string value,
        ref bool changed)
    {
        switch (key)
        {
            case Color when TryParseHex(value, out var color) && attrs.ObjectColor.ToArgb() != color.ToArgb():
                attrs.ObjectColor = color;
                changed = true;
                break;
            case ColorSource when Enum.TryParse<ObjectColorSource>(value, out var colorSource)
                                  && attrs.ColorSource != colorSource:
                attrs.ColorSource = colorSource;
                changed = true;
                break;
            case MaterialIndex when int.TryParse(value,
                     System.Globalization.NumberStyles.Integer,
                     System.Globalization.CultureInfo.InvariantCulture, out var mi)
                     && mi >= -1 && mi < doc.Materials.Count
                     && attrs.MaterialIndex != mi:
                attrs.MaterialIndex = mi;
                changed = true;
                break;
            case MaterialSource when Enum.TryParse<ObjectMaterialSource>(value, out var matSource)
                                     && attrs.MaterialSource != matSource:
                attrs.MaterialSource = matSource;
                changed = true;
                break;
            case Layer when Guid.TryParse(value, out var layerGuid):
                var layer = doc.Layers.FindId(layerGuid);
                if (layer is not null && attrs.LayerIndex != layer.Index)
                {
                    attrs.LayerIndex = layer.Index;
                    changed = true;
                }
                break;
        }
    }

    /// <summary>Apply genesis/pool object attributes after geometry replace (identity-pose defaults).</summary>
    public static bool ApplyAttributes(RhinoDoc doc, RhinoObject obj, ObjectAttributes source)
    {
        var attrs = source.Duplicate();
        attrs.ObjectId = obj.Id;
        return doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
    }

    /// <summary>
    /// Attributes for geometry pool blobs: geometry-only storage. Appearance (color/material/layer) is owned by
    /// the timeline — baking live attrs into pool blobs made every Land/scrub bleed the latest look backward.
    /// </summary>
    public static ObjectAttributes ForGeometryPool(ObjectAttributes? source)
    {
        var attrs = source?.Duplicate() ?? new ObjectAttributes();
        try
        {
            var keys = attrs.GetUserStrings()?.AllKeys ?? Array.Empty<string>();
            foreach (var key in keys)
            {
                if (string.IsNullOrWhiteSpace(key)) continue;
                if (key.StartsWith("ooo_", StringComparison.OrdinalIgnoreCase)
                    || key.StartsWith("OOO", StringComparison.Ordinal))
                    attrs.SetUserString(key, null);
            }
        }
        catch
        {
            // best-effort; pool geometry must not depend on connector bookkeeping
        }
        attrs.ObjectColor = System.Drawing.Color.FromArgb(255, 128, 128, 128);
        attrs.ColorSource = ObjectColorSource.ColorFromObject;
        attrs.MaterialIndex = -1;
        attrs.MaterialSource = ObjectMaterialSource.MaterialFromObject;
        // Neutral layer — Seal/Moment scrub restores membership via ScrubAppearance / Land.
        attrs.LayerIndex = 0;
        return attrs;
    }

    /// <summary>Fallback when no connect-time baseline exists (legacy session).</summary>
    public static Dictionary<string, string> NeutralBaseline()
    {
        return new Dictionary<string, string>(StringComparer.Ordinal)
        {
            [Color] = JsonString("#808080"),
            [ColorSource] = JsonString(ObjectColorSource.ColorFromObject.ToString()),
            [MaterialIndex] = "-1",
            [MaterialSource] = JsonString(ObjectMaterialSource.MaterialFromObject.ToString()),
        };
    }

    /// <summary>One-line trace so testers can see where Land got each object's look.</summary>
    public static string DescribeLandAppearance(
        IReadOnlyDictionary<string, JsonElement> config,
        IReadOnlyDictionary<string, string>? baseline,
        RhinoObject obj)
    {
        var hasTimelineColor = config.ContainsKey(Color);
        var hasTimelineMat = config.ContainsKey("material");
        var source = hasTimelineColor || hasTimelineMat ? "timeline"
            : "pre-appearance-default";
        var mat = MaterialAsset.Fingerprint(obj) != 0 ? "render-mat" : "no-render-mat";
        var layer = obj.Attributes.LayerIndex >= 0 && obj.Document is not null
                    && obj.Attributes.LayerIndex < obj.Document.Layers.Count
            ? obj.Document.Layers[obj.Attributes.LayerIndex].Name
            : "?";
        return $"color={ToHex(obj.Attributes.ObjectColor)} src={obj.Attributes.ColorSource} layer={layer} {mat} ←{source} (timeline={FormatConfigKeys(config)} baseline={FormatBaselineKeys(baseline)})";
    }

    /// <summary>
    /// When Land shows a strong color (e.g. neon green) but the timeline at this record has no color/material,
    /// explain the most likely source so testers can trace sudden appearance changes.
    /// </summary>
    public static string? DiagnoseUnexpectedColor(
        IReadOnlyDictionary<string, JsonElement> config,
        IReadOnlyDictionary<string, string>? baseline,
        RhinoObject obj)
    {
        config ??= new Dictionary<string, JsonElement>();
        baseline ??= NeutralBaseline();

        var hasTimelineColor = config.ContainsKey(Color);
        var hasTimelineMat = config.ContainsKey("material");
        if (hasTimelineColor || hasTimelineMat) return null;

        var actual = ToHex(obj.Attributes.ObjectColor);
        if (!IsStrongColor(actual)) return null;

        var expected = obj.Attributes.LayerIndex >= 0 && obj.Document is not null
                       && obj.Attributes.LayerIndex < obj.Document.Layers.Count
            ? ToHex(obj.Document.Layers[obj.Attributes.LayerIndex].Color)
            : "#808080";
        if (obj.Attributes.ColorSource == ObjectColorSource.ColorFromObject
            && TryResolveProperty(config, baseline, Color, out var expHex))
            expected = expHex;
        if (string.Equals(actual, expected, StringComparison.OrdinalIgnoreCase)) return null;

        var causes = new List<string>();
        if (baseline.TryGetValue(Color, out var baseJson)
            && ParseJsonLiteral(baseJson) is { Length: > 0 } baseHex
            && IsStrongColor(baseHex))
            causes.Add($"baseline was already {baseHex} at first registration (re-Connect (dc) before coloring)");

        if (obj.Attributes.ColorSource == ObjectColorSource.ColorFromLayer
            && obj.Document is not null
            && obj.Attributes.LayerIndex >= 0
            && obj.Attributes.LayerIndex < obj.Document.Layers.Count)
        {
            var layer = obj.Document.Layers[obj.Attributes.LayerIndex];
            var layerHex = ToHex(layer.Color);
            if (IsStrongColor(layerHex))
                causes.Add($"layer \"{layer.Name}\" color is {layerHex} (ByLayer bleed)");
            if (layer.RenderMaterial is not null)
                causes.Add($"layer \"{layer.Name}\" still has render material \"{layer.RenderMaterial.Name}\"");
        }

        if (MaterialAsset.Fingerprint(obj) != 0)
        {
            var rm = obj.RenderMaterial;
            causes.Add(rm is not null
                ? $"object still has render material \"{rm.Name}\" (emission/PBR can look neon)"
                : "object render-material fingerprint is non-zero");
        }

        if (causes.Count == 0)
            causes.Add("unknown — Connect (dc), then inspect this object in Dood");

        return $"expected ~{expected} but document shows {actual} ({obj.Attributes.ColorSource}): {string.Join("; ", causes)}";
    }

    /// <summary>Full appearance breakdown for OooTraceAppearance (selected object or all tracked nodes).</summary>
    public static string TraceReport(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        RhinoObject obj,
        string nodeId,
        string? atRecordId)
    {
        var baseline = session.GetAppearanceBaseline(nodeId);
        var snap = session.GetAppearanceSnapshot(nodeId);
        var lines = new List<string>
        {
            $"── {nodeId} ({obj.ObjectType}) guid={obj.Id}",
            $"  document now: color={ToHex(obj.Attributes.ObjectColor)} src={obj.Attributes.ColorSource} matIdx={obj.Attributes.MaterialIndex} matSrc={obj.Attributes.MaterialSource}",
        };

        var rm = obj.RenderMaterial;
        lines.Add(rm is not null
            ? $"  render material: \"{rm.Name}\" hash={MaterialAsset.Fingerprint(obj)}"
            : "  render material: (none)");

        if (obj.Attributes.LayerIndex >= 0 && obj.Attributes.LayerIndex < doc.Layers.Count)
        {
            var layer = doc.Layers[obj.Attributes.LayerIndex];
            lines.Add($"  layer \"{layer.Name}\": color={ToHex(layer.Color)} renderMat={layer.RenderMaterial?.Name ?? "(none)"}");
            var layerJson = session.GetLayerJson(layer.Id);
            lines.Add(layerJson is not null ? $"  layer baseline json: {layerJson}" : "  layer baseline json: (not seeded — Connect (dc))");
        }

        lines.Add(baseline is not null
            ? $"  connect baseline: {FormatBaselineDict(baseline)}"
            : "  connect baseline: (missing — Land uses neutral gray)");
        lines.Add(snap is not null
            ? $"  session snapshot: {FormatBaselineDict(snap)}"
            : "  session snapshot: (none)");

        if (!string.IsNullOrEmpty(atRecordId) && !string.IsNullOrEmpty(session.ProjectId))
        {
            try
            {
                var pull = client
                    .PullConfigurationAsync(session.ProjectId, atRecordId, "rhino", session.TimelineId)
                    .GetAwaiter()
                    .GetResult();
                var entity = pull.Configuration.Entities.FirstOrDefault(e =>
                    string.Equals(e.NodeId, nodeId, StringComparison.Ordinal));
                if (entity is not null)
                {
                    lines.Add($"  timeline @ {ShortRecordId(atRecordId)}: {FormatConfigDict(entity.Appearance.Properties)}");
                    var bleed = DiagnoseUnexpectedColor(entity.Appearance.Properties, baseline, obj);
                    if (bleed is not null)
                        lines.Add($"  WARN: {bleed}");
                }
                else
                    lines.Add($"  timeline @ record: node not in configuration");
            }
            catch (Exception ex)
            {
                lines.Add($"  timeline pull failed: {ex.Message}");
            }
        }

        return string.Join(System.Environment.NewLine, lines);
    }

    private static string ShortRecordId(string recordId) =>
        recordId.Length <= 12 ? recordId : recordId.Substring(0, 12);

    private static string FormatConfigKeys(IReadOnlyDictionary<string, JsonElement> config) =>
        config.Count == 0 ? "(empty)" : string.Join(",", config.Keys);

    private static string FormatBaselineKeys(IReadOnlyDictionary<string, string>? baseline) =>
        baseline is null || baseline.Count == 0 ? "(empty)" : string.Join(",", baseline.Keys);

    private static string FormatBaselineDict(IReadOnlyDictionary<string, string> dict)
    {
        var parts = new List<string>();
        foreach (var kvp in dict)
        {
            var v = kvp.Key == MaterialIndex ? kvp.Value : ParseJsonLiteral(kvp.Value) ?? kvp.Value;
            parts.Add($"{kvp.Key}={v}");
        }
        return string.Join(" ", parts);
    }

    private static string FormatConfigDict(IReadOnlyDictionary<string, JsonElement> config)
    {
        if (config.Count == 0) return "(no appearance in timeline at this record)";
        var parts = new List<string>();
        foreach (var kvp in config)
        {
            parts.Add(kvp.Key switch
            {
                Color => $"{kvp.Key}={kvp.Value}",
                "material" => $"{kvp.Key}={(kvp.Value.ValueKind == System.Text.Json.JsonValueKind.Null ? "null" : "blob")}",
                _ => $"{kvp.Key}={kvp.Value}",
            });
        }
        return string.Join(" ", parts);
    }

    private static bool IsStrongColor(string hex)
    {
        if (!TryParseHex(hex, out var c)) return false;
        var max = Math.Max(c.R, Math.Max(c.G, c.B));
        var min = Math.Min(c.R, Math.Min(c.G, c.B));
        return max >= 200 && max - min >= 120;
    }

    /// <summary>Resolve which layer an object belongs to at this record (config overrides baseline).</summary>
    public static bool TryResolveLayerGuid(
        IReadOnlyDictionary<string, JsonElement> config,
        IReadOnlyDictionary<string, string>? baseline,
        out Guid layerId)
    {
        layerId = Guid.Empty;
        return TryResolveProperty(config, baseline, Layer, out var text)
               && Guid.TryParse(text, out layerId);
    }

    private static bool TryResolveProperty(
        IReadOnlyDictionary<string, JsonElement> config,
        IReadOnlyDictionary<string, string>? baseline,
        string key,
        out string value)
    {
        value = "";
        if (config.TryGetValue(key, out var el))
        {
            if (el.ValueKind == JsonValueKind.String)
            {
                value = el.GetString() ?? "";
                return value.Length > 0;
            }
            if (el.ValueKind == JsonValueKind.Number && el.TryGetInt32(out var n))
            {
                value = n.ToString(System.Globalization.CultureInfo.InvariantCulture);
                return true;
            }
        }

        if (baseline is not null && baseline.TryGetValue(key, out var json))
        {
            if (string.Equals(json, "null", StringComparison.Ordinal))
                return false;
            if (key == MaterialIndex)
            {
                value = json;
                return true;
            }
            var parsed = ParseJsonLiteral(json);
            if (!string.IsNullOrEmpty(parsed))
            {
                value = parsed;
                return true;
            }
        }

        return false;
    }

    private static string? ParseJsonLiteral(string jsonLiteral)
    {
        try
        {
            return JsonSerializer.Deserialize<string>(jsonLiteral);
        }
        catch
        {
            return null;
        }
    }

    private static bool TryGetString(
        IReadOnlyDictionary<string, JsonElement> properties, string key, out string value)
    {
        value = "";
        if (!properties.TryGetValue(key, out var el) || el.ValueKind != JsonValueKind.String)
            return false;
        value = el.GetString() ?? "";
        return value.Length > 0;
    }

    private static string ToHex(System.Drawing.Color c) => $"#{c.R:X2}{c.G:X2}{c.B:X2}";

    public static bool TryParseHex(string hex, out System.Drawing.Color color)
    {
        color = System.Drawing.Color.Black;
        if (string.IsNullOrWhiteSpace(hex)) return false;
        var s = hex.TrimStart('#');
        if (s.Length != 6) return false;
        if (!int.TryParse(s, System.Globalization.NumberStyles.HexNumber,
                System.Globalization.CultureInfo.InvariantCulture, out var rgb))
            return false;
        color = System.Drawing.Color.FromArgb(255, (rgb >> 16) & 0xFF, (rgb >> 8) & 0xFF, rgb & 0xFF);
        return true;
    }

    private static string JsonString(string s) => JsonSerializer.Serialize(s);
}
