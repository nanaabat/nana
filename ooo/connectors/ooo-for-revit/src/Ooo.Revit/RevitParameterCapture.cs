using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using Autodesk.Revit.DB;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Capture and replay Revit instance/type parameters as OOO material-channel deltas.</summary>
internal static class RevitParameterCapture
{
    private static readonly HashSet<string> NoiseParameterNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "Mark",
        "Comments",
        "Image",
        "Design Option",
        "Workset",
        "Edited by",
        "Type Mark",
        "Type Comments",
        "Type Image",
        "Export to IFC",
        "Export to IFC As",
        "IfcGUID",
        "OmniClass Number",
        "OmniClass Title",
        "Keynote",
        "Model",
        "Manufacturer",
        "URL",
        "Description",
        "Assembly Code",
        "Assembly Description",
        "Cost",
    };

    public static Dictionary<string, string> Snapshot(Element element)
    {
        var snap = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (Parameter param in element.Parameters)
            TryAddParameter(param, snap);
        AddTypeId(element, snap);
        return snap;
    }

    public static List<RecordBuilder.MaterialChangePayload> Diff(
        string nodeId,
        IReadOnlyDictionary<string, string> oldSnap,
        IReadOnlyDictionary<string, string> newSnap)
    {
        var changes = new List<RecordBuilder.MaterialChangePayload>();
        var keys = new HashSet<string>(oldSnap.Keys, StringComparer.Ordinal);
        keys.UnionWith(newSnap.Keys);

        foreach (var key in keys)
        {
            oldSnap.TryGetValue(key, out var oldVal);
            newSnap.TryGetValue(key, out var newVal);
            oldVal ??= "null";
            newVal ??= "null";
            if (string.Equals(oldVal, newVal, StringComparison.Ordinal)) continue;
            changes.Add(new RecordBuilder.MaterialChangePayload(nodeId, key, oldVal, newVal));
        }

        return changes;
    }

    public static void ApplyProperties(Element element, IReadOnlyDictionary<string, JsonElement> properties)
    {
        foreach (var kvp in properties)
        {
            if (string.Equals(kvp.Key, "type_id", StringComparison.Ordinal))
            {
                ApplyTypeId(element, kvp.Value);
                continue;
            }

            if (!kvp.Key.StartsWith("param:", StringComparison.Ordinal)) continue;
            var name = kvp.Key.Substring("param:".Length);
            ApplyByName(element, name, kvp.Value);
        }
    }

    public static int ApplySnapshot(Element element, IReadOnlyDictionary<string, string> snapshot)
    {
        var applied = 0;
        foreach (var kvp in snapshot)
        {
            if (string.Equals(kvp.Key, "type_id", StringComparison.Ordinal))
            {
                if (ApplyTypeIdLiteral(element, kvp.Value)) applied++;
                continue;
            }

            if (!kvp.Key.StartsWith("param:", StringComparison.Ordinal)) continue;
            if (ApplyByNameLiteral(element, kvp.Key.Substring("param:".Length), kvp.Value))
                applied++;
        }

        return applied;
    }

    private static void TryAddParameter(Parameter param, Dictionary<string, string> snap)
    {
        if (!param.HasValue || param.IsReadOnly) return;
        if (param.Definition is null) return;
        if (param.StorageType == StorageType.None) return;

        var name = param.Definition.Name;
        if (NoiseParameterNames.Contains(name)) return;

        snap[$"param:{name}"] = ToJsonLiteral(param);
    }

    private static void AddTypeId(Element element, Dictionary<string, string> snap)
    {
        var typeId = element.GetTypeId();
        if (typeId == ElementId.InvalidElementId) return;
        snap["type_id"] = QuoteJson(typeId.Value.ToString(CultureInfo.InvariantCulture));
    }

    private static bool ApplyTypeId(Element element, JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Null) return false;
        var raw = value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : value.GetRawText();
        return ApplyTypeIdLiteral(element, raw is null ? "null" : QuoteIfNeeded(raw));
    }

    private static bool ApplyTypeIdLiteral(Element element, string jsonLiteral)
    {
        if (!TryParseJsonLiteral(jsonLiteral, out var text) || !long.TryParse(text, NumberStyles.Integer, CultureInfo.InvariantCulture, out var id))
            return false;
        if (element.GetTypeId().Value == id) return false;
        try
        {
            element.ChangeTypeId(new ElementId(id));
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static bool ApplyByName(Element element, string name, JsonElement value) =>
        ApplyByNameLiteral(element, name, value.GetRawText());

    private static bool ApplyByNameLiteral(Element element, string name, string jsonLiteral)
    {
        var param = FindParameter(element, name);
        if (param is null || param.IsReadOnly) return false;
        return TrySetParameter(param, jsonLiteral);
    }

    private static Parameter? FindParameter(Element element, string name)
    {
        foreach (Parameter param in element.Parameters)
        {
            if (param.Definition?.Name.Equals(name, StringComparison.OrdinalIgnoreCase) == true)
                return param;
        }

        return null;
    }

    private static bool TrySetParameter(Parameter param, string jsonLiteral)
    {
        try
        {
            switch (param.StorageType)
            {
                case StorageType.Double:
                    if (!TryParseJsonLiteral(jsonLiteral, out var dText)
                        || !double.TryParse(dText, NumberStyles.Float, CultureInfo.InvariantCulture, out var dVal))
                        return false;
                    if (Math.Abs(param.AsDouble() - dVal) < 1e-6) return false;
                    return param.Set(dVal);
                case StorageType.Integer:
                    if (!TryParseJsonLiteral(jsonLiteral, out var iText)
                        || !int.TryParse(iText, NumberStyles.Integer, CultureInfo.InvariantCulture, out var iVal))
                        return false;
                    if (param.AsInteger() == iVal) return false;
                    return param.Set(iVal);
                case StorageType.String:
                    if (!TryParseJsonLiteral(jsonLiteral, out var sText)) return false;
                    var current = param.AsString() ?? "";
                    if (string.Equals(current, sText, StringComparison.Ordinal)) return false;
                    return param.Set(sText);
                case StorageType.ElementId:
                    if (string.Equals(jsonLiteral.Trim(), "null", StringComparison.OrdinalIgnoreCase))
                        return false;
                    if (!TryParseJsonLiteral(jsonLiteral, out var idText)
                        || !long.TryParse(idText, NumberStyles.Integer, CultureInfo.InvariantCulture, out var idVal))
                        return false;
                    var target = new ElementId(idVal);
                    if (param.AsElementId() == target) return false;
                    return param.Set(target);
                default:
                    return false;
            }
        }
        catch
        {
            return false;
        }
    }

    private static string ToJsonLiteral(Parameter param) =>
        param.StorageType switch
        {
            StorageType.Double => param.AsDouble().ToString("R", CultureInfo.InvariantCulture),
            StorageType.Integer => param.AsInteger().ToString(CultureInfo.InvariantCulture),
            StorageType.String => QuoteJson(param.AsString() ?? ""),
            StorageType.ElementId => param.AsElementId() == ElementId.InvalidElementId
                ? "null"
                : QuoteJson(param.AsElementId().Value.ToString(CultureInfo.InvariantCulture)),
            _ => "null",
        };

    private static string QuoteJson(string value) =>
        "\"" + value.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";

    private static string QuoteIfNeeded(string raw) =>
        raw.StartsWith("\"", StringComparison.Ordinal) ? raw : QuoteJson(raw);

    private static bool TryParseJsonLiteral(string jsonLiteral, out string text)
    {
        text = "";
        if (string.IsNullOrWhiteSpace(jsonLiteral) || string.Equals(jsonLiteral, "null", StringComparison.OrdinalIgnoreCase))
            return false;
        if (jsonLiteral.StartsWith("\"", StringComparison.Ordinal))
        {
            try
            {
                text = JsonSerializer.Deserialize<string>(jsonLiteral) ?? "";
                return true;
            }
            catch
            {
                return false;
            }
        }

        text = jsonLiteral.Trim();
        return true;
    }
}
