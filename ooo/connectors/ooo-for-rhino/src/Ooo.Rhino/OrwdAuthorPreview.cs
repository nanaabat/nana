using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Brief-driven first-start massings drawn into the Rhino viewport.
/// Multiple variants per intent so Visual next offers real explore choices.
/// </summary>
public static class OrwdAuthorPreview
{
    public const string AttrKey = "ooo_orwd_author_preview";
    public const string AcceptedKey = "ooo_orwd_accepted";
    public const string VariantKey = "ooo_orwd_author_variant";
    public const string OriginKey = "ooo_orwd_origin"; // "x,y,z,scale"

    public readonly struct Result
    {
        public bool Ok { get; init; }
        public int Added { get; init; }
        public string Kind { get; init; }
        public string Variant { get; init; }
        public string Message { get; init; }
    }

    public readonly struct VariantOption
    {
        public string Id { get; init; }
        public string Label { get; init; }
        public string Variant { get; init; }
        public string Hint { get; init; }
    }

    public static int Clear(RhinoDoc? doc) => ClearTagged(doc, AttrKey);

    public static int ClearAccepted(RhinoDoc? doc) => ClearTagged(doc, AcceptedKey);

    private static int ClearTagged(RhinoDoc? doc, string key)
    {
        if (doc is null) return 0;
        var ids = new List<Guid>();
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted) continue;
            if (obj.Attributes.GetUserString(key) == "1")
                ids.Add(obj.Id);
        }
        var n = 0;
        foreach (var id in ids)
        {
            if (doc.Objects.Delete(id, quiet: true))
                n++;
        }
        if (n > 0)
            doc.Views.Redraw();
        return n;
    }

    /// <summary>Words in the brief that steer Suggest + geometry (works for any kind).</summary>
    public readonly struct IntentStyle
    {
        public bool Curvy { get; init; }
        public bool Angular { get; init; }
        public bool Detailed { get; init; }
        public bool Tall { get; init; }
        public bool Layered { get; init; }
        public bool Soft { get; init; }
        public bool Long { get; init; }
        public bool Compact { get; init; }

        public static IntentStyle Parse(string? intentText)
        {
            var t = (intentText ?? "").ToLowerInvariant();
            return new IntentStyle
            {
                Curvy = ContainsAny(t, "curv", "round", "organic", "soft", "fluid", "blob", "smooth"),
                Angular = ContainsAny(t, "angular", "sharp", "facet", "boxy", "crystal", "hard edge"),
                Detailed = ContainsAny(t, "detail", "rich", "intricate", "ornate", "fine"),
                Tall = ContainsAny(t, "tall", "high", "vertical", "towering"),
                Layered = ContainsAny(t, "layer", "strata", "stacked", "laminat"),
                Soft = ContainsAny(t, "soft", "gentle", "muted"),
                Long = ContainsAny(t, "long", "stretch", "elongat", "low rider"),
                Compact = ContainsAny(t, "compact", "small", "tiny", "mini"),
            };
        }
    }

    /// <summary>First-start explore rows for a brief (visually distinct starts).</summary>
    public static IReadOnlyList<VariantOption> VariantsForBrief(
        string? intentText,
        int diversifyRound = 0,
        ISet<string>? excludeIds = null)
    {
        var intent = (intentText ?? "").Trim();
        if (intent.Length == 0)
            return Array.Empty<VariantOption>();

        var kind = Classify(intent);
        var style = IntentStyle.Parse(intent);
        var noun = kind == "massing"
            ? (intent.Length > 22 ? intent.Substring(0, 21).TrimEnd() + "…" : intent)
            : kind;

        var list = new List<VariantOption>();

        // Brief adjectives become first-class Suggest rows (any kind: car, house, chair…).
        if (style.Curvy || style.Soft)
            list.Add(Opt(kind, "curvy", $"Curvy {noun}",
                "Softer stepped silhouette, rounded cabin / edges (matches brief)."));
        if (style.Angular)
            list.Add(Opt(kind, "angular", $"Angular {noun}",
                "Faceted / crystalline masses with sharp edges."));
        if (style.Detailed)
            list.Add(Opt(kind, "detailed", $"Detailed {noun}",
                "More parts on named layers (glass, trim, structure)."));
        if (style.Layered)
            list.Add(Opt(kind, "layered", $"Layered {noun}",
                "Clear ORWD::windows / body / trim / roof split from the start."));
        if (style.Tall)
            list.Add(Opt(kind, "tall", $"Tall {noun}", "Taller massing proportions."));
        if (style.Long)
            list.Add(Opt(kind, "long", $"Long {noun}", "Stretched / elongated silhouette."));

        // Kind design types (always available alongside adjective rows).
        list.AddRange(KindFirstStarts(kind, noun));

        return RotateExclude(list.ToArray(), diversifyRound, excludeIds, take: 6);
    }

    private static IEnumerable<VariantOption> KindFirstStarts(string kind, string noun) =>
        kind switch
        {
            "opera_house" => new[]
            {
                Opt(kind, "shell", "Shell auditorium", "Curved shell masses on a podium."),
                Opt(kind, "flytower", "Fly-tower hall", "Tall stage tower + seating bowl."),
                Opt(kind, "plaza", "Plaza approach", "Wide plaza + glass foyer."),
                Opt(kind, "parts", "Parts kit · opera", "Exploded podium / shells / tower."),
            },
            "house" => new[]
            {
                Opt(kind, "cottage", "Cottage", "Pitched-roof cottage + window grid."),
                Opt(kind, "townhouse", "Townhouse", "Tall narrow street front."),
                Opt(kind, "villa", "Villa courtyard", "L-plan villa with wing."),
                Opt(kind, "cabin", "Cabin", "Lodge massing with deep roof."),
                Opt(kind, "barn", "Barn / gable", "Long gable barn."),
                Opt(kind, "parts", "Parts kit · house", "Exploded walls / roof / windows."),
            },
            "car" => new[]
            {
                Opt(kind, "sedan", "Sedan", "Body, cabin, glass, wheels, lights."),
                Opt(kind, "coupe", "Coupe", "Lower cabin, longer hood."),
                Opt(kind, "suv", "SUV", "Tall crossover + roof rails."),
                Opt(kind, "hatch", "Hatchback", "Compact cabin + rear lift."),
                Opt(kind, "parts", "Parts kit · car", "Exploded body / glass / wheels."),
            },
            _ => new[]
            {
                Opt(kind, "detailed", $"Detailed {noun}", $"Readable {kind} with parts on layers."),
                Opt(kind, "open", $"Open {noun}", $"Open / unfolded {kind} silhouette."),
                Opt(kind, "closed", $"Closed {noun}", $"Compact closed {kind} block-in."),
                Opt(kind, "parts", $"Parts kit · {noun}", "Exploded parts on ORWD layers."),
            },
        };

    private static VariantOption Opt(string kind, string variant, string label, string hint) =>
        new()
        {
            Id = $"structural-author-massing:{kind}:{variant}",
            Label = label,
            Variant = variant,
            Hint = hint,
        };

    /// <summary>
    /// After Accept: Suggest improves the accepted object using the brief language
    /// (curvy, layered, detailed…) for every kind, not only car/house.
    /// </summary>
    public static IReadOnlyList<VariantOption> VariantsForRefine(
        string kind, string chosenVariant, int stage,
        int diversifyRound = 0,
        ISet<string>? excludeIds = null,
        string? intentText = null)
    {
        var noun = string.IsNullOrWhiteSpace(kind) ? "massing" : kind;
        var baseStage = Math.Max(0, stage);
        var style = IntentStyle.Parse(intentText);
        var list = new List<VariantOption>();

        // Universal improvement moves (every kind).
        list.Add(OptRefine(noun, "layers", baseStage, $"Improve layers · {noun}",
            "Split glass / body / trim / roof onto ORWD:: named layers."));
        list.Add(OptRefine(noun, "detail", baseStage, $"Add detail · {noun}",
            "Keep the accepted silhouette; add readable parts in place."));

        // Brief-driven moves: "curvy car" → Make more curvy, etc.
        if (style.Curvy || style.Soft || string.IsNullOrWhiteSpace(intentText))
            list.Add(OptRefine(noun, "curve", baseStage, $"Make more curvy · {noun}",
                "Soften silhouette with stepped rounds / arches (brief: curvy/soft)."));
        if (style.Angular)
            list.Add(OptRefine(noun, "facet", baseStage, $"Make more angular · {noun}",
                "Sharper facets and crystal edges."));
        if (style.Detailed)
            list.Add(OptRefine(noun, "windows", baseStage, $"Enrich surfaces · {noun}",
                "More glass / trim articulation on layers."));
        if (style.Tall || style.Long || style.Compact)
            list.Add(OptRefine(noun, "proportion", baseStage, $"Match brief proportions · {noun}",
                style.Tall ? "Taller" : style.Long ? "Longer" : "More compact"));

        // Always available extras.
        list.Add(OptRefine(noun, "windows", baseStage + 1, $"Add glass / openings · {noun}",
            "Windows / glazing on ORWD::windows (blue)."));
        list.Add(OptRefine(noun, "ports", baseStage, $"Add hardware · {noun}",
            "Lights, handles, feet, fixtures in place."));
        list.Add(OptRefine(noun, "alt", baseStage, $"Alternate type · {noun}",
            $"Same spot, different design type (was {chosenVariant})."));

        if (kind is "house" or "opera_house")
            list.Add(OptRefine(noun, "roof", baseStage + 1, $"Revise roof · {noun}",
                "Roof / eave on ORWD::roof."));

        // Prefer brief-driven rows first, then rotate.
        return RotateExclude(list.ToArray(), diversifyRound, excludeIds, take: 5);
    }

    private static VariantOption OptRefine(
        string noun, string move, int stage, string label, string hint) =>
        new()
        {
            Id = $"structural-author-refine:{noun}:{move}:{stage}",
            Label = label,
            Variant = $"refine-{move}-{stage}",
            Hint = hint,
        };

    private static IReadOnlyList<VariantOption> RotateExclude(
        VariantOption[] all, int diversifyRound, ISet<string>? excludeIds, int take)
    {
        if (all.Length == 0) return Array.Empty<VariantOption>();
        var filtered = excludeIds is null || excludeIds.Count == 0
            ? all.ToList()
            : all.Where(o => !excludeIds.Contains(o.Id)).ToList();
        if (filtered.Count == 0)
            filtered = all.ToList(); // all disliked: reshuffle full set

        var start = Math.Abs(diversifyRound) % filtered.Count;
        var rotated = new List<VariantOption>(filtered.Count);
        for (var i = 0; i < filtered.Count; i++)
            rotated.Add(filtered[(start + i) % filtered.Count]);

        if (rotated.Count <= take) return rotated;
        return rotated.Take(take).ToList();
    }

    public static string ParseVariant(string? rowId, string? fallback = "detailed")
    {
        if (string.IsNullOrWhiteSpace(rowId)) return fallback ?? "detailed";
        var parts = rowId.Split(':');
        if (rowId.StartsWith("structural-author-refine:", StringComparison.Ordinal)
            && parts.Length >= 3)
            return ("refine-" + parts[2]).ToLowerInvariant();
        if (parts.Length >= 3 && !string.IsNullOrWhiteSpace(parts[2]))
            return parts[2].Trim().ToLowerInvariant();
        return fallback ?? "detailed";
    }

    public static bool IsAuthorRow(string? rowId, string? applyAs) =>
        string.Equals(applyAs, "author_preview", StringComparison.OrdinalIgnoreCase)
        || (!string.IsNullOrWhiteSpace(rowId)
            && (rowId.StartsWith("structural-author-massing", StringComparison.Ordinal)
                || rowId.StartsWith("structural-author-refine", StringComparison.Ordinal)));

    public static bool IsRefineRow(string? rowId) =>
        !string.IsNullOrWhiteSpace(rowId)
        && rowId.StartsWith("structural-author-refine:", StringComparison.Ordinal);

    /// <summary>
    /// Draw massing. Pass forceOrigin/forceScale + replaceAccepted to rebuild the
    /// accepted object in place (refine), not a second copy beside it.
    /// </summary>
    public static Result Apply(
        RhinoDoc? doc,
        string? intentText,
        string? variant = "detailed",
        Point3d? forceOrigin = null,
        double? forceScale = null,
        bool replaceAccepted = false,
        string? refineKeepVariant = null)
    {
        if (doc is null)
            return new Result { Ok = false, Message = "No document.", Kind = "", Variant = "" };

        Clear(doc);
        if (replaceAccepted)
            ClearAccepted(doc);

        var intent = (intentText ?? "").Trim();
        var kind = Classify(intent);
        var v = string.IsNullOrWhiteSpace(variant) ? "detailed" : variant.Trim().ToLowerInvariant();
        if (v == "compact") v = "closed";

        var origin = forceOrigin ?? PlacementOrigin(doc);
        var scale = forceScale ?? (forceOrigin is not null ? 1.0 : PlacementScale(doc));
        if (forceScale is double fs && fs > 0)
            scale = fs;

        int added;
        var style = IntentStyle.Parse(intent);
        if (v.StartsWith("refine-", StringComparison.Ordinal))
        {
            added = BuildRefine(doc, origin, scale, kind, v, intent, refineKeepVariant);
        }
        else
        {
            var kitVariant = MapStyleVariantToKit(kind, v);
            added = DispatchKind(doc, origin, scale, kind, kitVariant, intent);
            // Brief adjectives ("curvy", "layered"…) apply to every kind after the kit.
            added += ApplyStylePasses(doc, origin, scale, kind, v, style);
        }

        StampOrigin(doc, AttrKey, origin, scale);
        doc.Views.Redraw();
        return new Result
        {
            Ok = added > 0,
            Added = added,
            Kind = kind,
            Variant = v,
            Message = added > 0
                ? $"Drew {added} object(s) · {kind}/{v}."
                : "Could not draw massing.",
        };
    }

    public static bool TryReadOrigin(RhinoDoc? doc, out Point3d origin, out double scale)
    {
        origin = Point3d.Origin;
        scale = 1.0;
        if (doc is null) return false;
        foreach (var key in new[] { AttrKey, AcceptedKey })
        {
            foreach (var obj in doc.Objects)
            {
                if (obj is null || obj.IsDeleted) continue;
                if (obj.Attributes.GetUserString(key) != "1") continue;
                var raw = obj.Attributes.GetUserString(OriginKey);
                if (string.IsNullOrWhiteSpace(raw)) continue;
                var parts = raw.Split(',');
                if (parts.Length < 4) continue;
                if (!double.TryParse(parts[0], System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out var x)) continue;
                if (!double.TryParse(parts[1], System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out var y)) continue;
                if (!double.TryParse(parts[2], System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out var z)) continue;
                if (!double.TryParse(parts[3], System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out var s) || s <= 0) continue;
                origin = new Point3d(x, y, z);
                scale = s;
                return true;
            }
        }
        return false;
    }

    public static int Commit(RhinoDoc? doc)
    {
        if (doc is null) return 0;
        var n = 0;
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted) continue;
            if (obj.Attributes.GetUserString(AttrKey) != "1") continue;
            var attrs = obj.Attributes.Duplicate();
            attrs.DeleteUserString(AttrKey);
            attrs.SetUserString(AcceptedKey, "1");
            if (!string.IsNullOrWhiteSpace(attrs.Name) && attrs.Name.StartsWith("ORWD preview", StringComparison.Ordinal))
                attrs.Name = attrs.Name.Replace("ORWD preview", "ORWD");
            if (doc.Objects.ModifyAttributes(obj.Id, attrs, quiet: true))
                n++;
        }
        if (n > 0)
            doc.Views.Redraw();
        return n;
    }

    private static void StampOrigin(RhinoDoc doc, string tagKey, Point3d origin, double scale)
    {
        var inv = System.Globalization.CultureInfo.InvariantCulture;
        var stamp = string.Format(inv, "{0},{1},{2},{3}", origin.X, origin.Y, origin.Z, scale);
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted) continue;
            if (obj.Attributes.GetUserString(tagKey) != "1") continue;
            var attrs = obj.Attributes.Duplicate();
            attrs.SetUserString(OriginKey, stamp);
            doc.Objects.ModifyAttributes(obj.Id, attrs, quiet: true);
        }
    }

    public static string Classify(string intent)
    {
        var t = intent.ToLowerInvariant();
        if (t.Length == 0) return "massing";
        if (ContainsAny(t, "laptop", "notebook", "macbook", "chromebook")) return "laptop";
        if (ContainsAny(t, "phone", "iphone", "android", "smartphone", "mobile")) return "phone";
        // Opera before house: "opera house" must not collapse to the house box kit.
        if (ContainsAny(t, "opera", "concert hall", "auditorium", "philharmonic")) return "opera_house";
        if (ContainsAny(t, "house", "home", "dwelling", "cottage", "cabin", "villa", "townhouse", "bungalow", "barn"))
            return "house";
        if (ContainsAny(t, "tower", "high-rise", "skyscraper", "highrise")) return "tower";
        if (ContainsAny(t, "chair", "seat", "stool", "armchair")) return "chair";
        if (ContainsAny(t, "desk", "workstation")) return "desk";
        if (ContainsAny(t, "table", "dining")) return "table";
        if (ContainsAny(t, "car", "auto", "vehicle", "sedan", "coupe")) return "car";
        if (ContainsAny(t, "mug", "cup", "coffee")) return "mug";
        if (ContainsAny(t, "door", "entry", "portal")) return "door";
        if (ContainsAny(t, "stair", "steps", "staircase")) return "stairs";
        if (ContainsAny(t, "pavilion", "canopy", "shelter", "gazebo")) return "pavilion";
        if (ContainsAny(t, "bridge", "span")) return "bridge";
        if (ContainsAny(t, "slab", "plinth", "pad", "platform")) return "slab";
        return "massing";
    }

    private static bool ContainsAny(string t, params string[] words) =>
        words.Any(w => t.Contains(w));

    private static Point3d PlacementOrigin(RhinoDoc doc)
    {
        var scene = SceneBounds(doc, skipAccepted: false);
        if (scene is null)
            return new Point3d(0, 0, 0);
        var s = scene.Value;
        var gap = Math.Max(s.Max.X - s.Min.X, 4.0) * 0.4;
        return new Point3d(s.Max.X + gap, s.Min.Y, s.Min.Z);
    }

    private static double PlacementScale(RhinoDoc doc)
    {
        var scene = SceneBounds(doc, skipAccepted: false);
        if (scene is null) return 1.0;
        var d = scene.Value.Diagonal.Length;
        if (d < 1) return 1.0;
        return Math.Max(0.35, Math.Min(2.5, d / 14.0));
    }

    private static BoundingBox? SceneBounds(RhinoDoc doc, bool skipAccepted)
    {
        var bb = BoundingBox.Empty;
        var any = false;
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            if (obj.Attributes.GetUserString(AttrKey) == "1") continue;
            if (skipAccepted && obj.Attributes.GetUserString(AcceptedKey) == "1") continue;
            var gbb = obj.Geometry.GetBoundingBox(true);
            if (!gbb.IsValid) continue;
            if (!any) { bb = gbb; any = true; }
            else bb.Union(gbb);
        }
        return any && bb.IsValid ? bb : null;
    }

    // ----- builders -----

    private static int BuildLaptop(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var parts = v == "parts";
        var closed = v is "closed" or "compact";
        var open = v is "open" or "detailed" || (!closed && !parts);
        if (v == "detailed") open = true;

        var w = 13.5 * s;
        var d = 9.2 * s;
        var baseH = 0.55 * s;
        var deckH = 0.18 * s;
        var screenH = 9.0 * s;
        var screenT = 0.35 * s;
        var bezel = 0.35 * s;
        var spread = parts ? 1.6 * s : 0;

        if (closed)
        {
            // Distinct silhouette: thin closed clamshell only (no upright screen).
            n += BoxAt(doc, o, w, d, baseH + screenT, "closed shell", Color.FromArgb(55, 90, 145));
            n += BoxAt(doc, o + new Vector3d(0.3 * s, 0.3 * s, baseH + screenT * 0.55),
                w - 0.6 * s, d - 0.6 * s, screenT * 0.25, "lid glass", Color.FromArgb(35, 50, 75));
            n += BoxAt(doc, o + new Vector3d(w * 0.42, d - 0.2 * s, (baseH + screenT) * 0.4),
                w * 0.16, 0.15 * s, 0.12 * s, "latch", Color.FromArgb(40, 55, 80));
            return n;
        }

        var baseOrigin = o + new Vector3d(spread, 0, 0);
        n += BoxAt(doc, baseOrigin, w, d, baseH, "laptop base", Color.FromArgb(70, 110, 170));
        n += BoxAt(doc, baseOrigin + new Vector3d(0.4 * s, 0.4 * s, baseH),
            w - 0.8 * s, d - 1.2 * s, deckH, "keyboard deck", Color.FromArgb(95, 130, 185));
        // Key row hints (detail that compact/closed never has)
        if (v == "detailed" || v == "open")
        {
            for (var row = 0; row < 3; row++)
            {
                n += BoxAt(doc,
                    baseOrigin + new Vector3d(0.7 * s, 1.2 * s + row * 0.85 * s, baseH + deckH),
                    w - 1.4 * s, 0.55 * s, 0.08 * s,
                    $"key row {row + 1}", Color.FromArgb(50, 70, 100));
            }
        }
        n += BoxAt(doc, baseOrigin + new Vector3d(w * 0.35, d * 0.12, baseH + deckH),
            w * 0.3, d * 0.18, 0.06 * s, "trackpad", Color.FromArgb(55, 75, 110));
        n += BoxAt(doc, baseOrigin + new Vector3d(0.2 * s, d - 0.25 * s, baseH * 0.35),
            w - 0.4 * s, 0.28 * s, baseH * 0.55, "hinge", Color.FromArgb(40, 55, 80));

        if (open)
        {
            var lidOrigin = baseOrigin + new Vector3d(0, d - screenT, baseH);
            n += BoxAt(doc, lidOrigin, w, screenT, screenH, "screen shell", Color.FromArgb(55, 90, 145));
            n += BoxAt(doc, lidOrigin + new Vector3d(bezel, screenT * 0.35, bezel),
                w - 2 * bezel, screenT * 0.35, screenH - 2 * bezel, "display", Color.FromArgb(30, 45, 70));
            n += BoxAt(doc, lidOrigin + new Vector3d(w * 0.47, screenT * 0.1, screenH - bezel * 0.7),
                w * 0.06, screenT * 0.5, 0.12 * s, "webcam", Color.FromArgb(20, 25, 35));
        }

        if (parts)
        {
            var kit = o + new Vector3d(0, d + 2 * s, 0);
            n += BoxAt(doc, kit, w * 0.9, d * 0.55, 0.2 * s, "keys plate", Color.FromArgb(120, 150, 190));
            n += BoxAt(doc, kit + new Vector3d(0, d * 0.7, 0), w * 0.35, d * 0.25, 0.15 * s, "battery", Color.FromArgb(80, 100, 70));
            n += BoxAt(doc, kit + new Vector3d(w * 0.5, d * 0.7, 0), w * 0.4, d * 0.2, 0.12 * s, "board", Color.FromArgb(60, 120, 70));
        }

        return n;
    }

    private static int DispatchKind(
        RhinoDoc doc, Point3d o, double s, string kind, string v, string intent) =>
        kind switch
        {
            "laptop" => BuildLaptop(doc, o, s, v),
            "phone" => BuildPhone(doc, o, s, v),
            "house" => BuildHouse(doc, o, s, v),
            "opera_house" => BuildOperaHouse(doc, o, s, v),
            "tower" => BuildTower(doc, o, s, v),
            "chair" => BuildChair(doc, o, s, v),
            "desk" => BuildDesk(doc, o, s, v),
            "table" => BuildTable(doc, o, s, v),
            "car" => BuildCar(doc, o, s, v),
            "mug" => BuildMug(doc, o, s, v),
            "door" => BuildDoor(doc, o, s, v),
            "stairs" => BuildStairs(doc, o, s, v),
            "pavilion" => BuildPavilion(doc, o, s, v),
            "bridge" => BuildBridge(doc, o, s, v),
            "slab" => BuildSlab(doc, o, s, v),
            _ => BuildGeneric(doc, o, s, v, intent),
        };

    private static string MapStyleVariantToKit(string kind, string v) =>
        v is "curvy" or "angular" or "layered" or "tall" or "long" or "soft"
            ? DefaultStyle(kind)
            : v;

    /// <summary>
    /// Refine always rebuilds the accepted kind/style, then improves it.
    /// Curve / layers / facet work for every kind from the brief language.
    /// </summary>
    private static int BuildRefine(
        RhinoDoc doc, Point3d o, double s, string kind, string variant, string intent,
        string? keepVariant)
    {
        var baseVariant = ResolveRefineBase(kind, variant, keepVariant);
        var style = IntentStyle.Parse(intent);
        var scale = s;
        if (variant.Contains("proportion"))
        {
            if (style.Tall) scale = s * 1.18;
            else if (style.Long) scale = s * (kind == "car" ? 1.2 : 1.12);
            else if (style.Compact) scale = s * 0.88;
            else scale = s * (kind == "car" ? 1.12 : 1.08);
        }

        var n = DispatchKind(doc, o, scale, kind, baseVariant, intent);

        // Brief-driven refine passes (any kind).
        if (variant.Contains("curve") || (variant.Contains("detail") && style.Curvy))
            n += ApplyCurvyPass(doc, o, scale, kind);
        if (variant.Contains("facet") || (variant.Contains("detail") && style.Angular))
            n += ApplyAngularPass(doc, o, scale, kind);
        if (variant.Contains("layers") || variant.Contains("windows"))
            n += ApplyLayersPass(doc, o, scale, kind);
        if (variant.Contains("detail") && !variant.Contains("curve") && !variant.Contains("facet"))
            n += AddRefineDetail(doc, o, scale, kind);
        if (variant.Contains("ports") || variant.Contains("hardware"))
            n += AddRefineHardware(doc, o, scale, kind);
        if (variant.Contains("roof") && kind is "house" or "opera_house")
        {
            n += BoxAt(doc, o + new Vector3d(-0.3 * s, -0.3 * s, 6.5 * scale),
                10 * scale, 8 * scale, 0.45 * scale, "roof plate revise", Color.FromArgb(110, 70, 50));
        }

        return n;
    }

    private static int ApplyStylePasses(
        RhinoDoc doc, Point3d o, double s, string kind, string variant, IntentStyle style)
    {
        var n = 0;
        var wantCurvy = variant is "curvy" or "soft" || style.Curvy;
        var wantAngular = variant == "angular" || style.Angular;
        var wantLayers = variant is "layered" or "detailed" || style.Layered || style.Detailed;
        if (wantCurvy) n += ApplyCurvyPass(doc, o, s, kind);
        if (wantAngular) n += ApplyAngularPass(doc, o, s, kind);
        if (wantLayers) n += ApplyLayersPass(doc, o, s, kind);
        if (variant == "tall" || style.Tall)
            n += BoxAt(doc, o + new Vector3d(0.4 * s, 0.4 * s, 4 * s),
                3 * s, 3 * s, 2.2 * s, "tall accent", Color.FromArgb(180, 170, 155));
        if (variant == "long" || style.Long)
            n += BoxAt(doc, o + new Vector3d(s * (kind == "car" ? 14 : 8), 0.3 * s, 1.2 * s),
                3.5 * s, 2.2 * s, 0.8 * s, "length stretch", Color.FromArgb(90, 100, 120));
        return n;
    }

    /// <summary>Approximate "curvy" with stepped rounds / arches (works for car, house, anything).</summary>
    private static int ApplyCurvyPass(RhinoDoc doc, Point3d o, double s, string kind)
    {
        var n = 0;
        if (kind == "car")
        {
            // Wheel arches + soft cabin shoulders.
            n += BoxAt(doc, o + new Vector3d(1.6 * s, -0.25 * s, 0.5 * s),
                2.2 * s, 0.35 * s, 1.4 * s, "wheel arch L", Color.FromArgb(45, 90, 150));
            n += BoxAt(doc, o + new Vector3d(1.6 * s, 5.9 * s, 0.5 * s),
                2.2 * s, 0.35 * s, 1.4 * s, "wheel arch R", Color.FromArgb(45, 90, 150));
            n += BoxAt(doc, o + new Vector3d(10.2 * s, -0.25 * s, 0.5 * s),
                2.2 * s, 0.35 * s, 1.4 * s, "wheel arch L", Color.FromArgb(45, 90, 150));
            n += BoxAt(doc, o + new Vector3d(10.2 * s, 5.9 * s, 0.5 * s),
                2.2 * s, 0.35 * s, 1.4 * s, "wheel arch R", Color.FromArgb(45, 90, 150));
            n += BoxAt(doc, o + new Vector3d(4.5 * s, 0.5 * s, 3.4 * s),
                5.5 * s, 5.2 * s, 0.35 * s, "cabin shoulder curve", Color.FromArgb(70, 130, 190));
            n += BoxAt(doc, o + new Vector3d(5.2 * s, 1.0 * s, 3.7 * s),
                4.0 * s, 4.2 * s, 0.45 * s, "roof dome step", Color.FromArgb(90, 150, 205));
            return n;
        }

        if (kind is "house" or "opera_house")
        {
            n += BoxAt(doc, o + new Vector3d(-0.5 * s, 1.5 * s, 3.2 * s),
                0.5 * s, 4 * s, 2.5 * s, "bay curve L", Color.FromArgb(210, 200, 180));
            n += BoxAt(doc, o + new Vector3d(9.5 * s, 1.5 * s, 3.2 * s),
                0.5 * s, 4 * s, 2.5 * s, "bay curve R", Color.FromArgb(210, 200, 180));
            n += BoxAt(doc, o + new Vector3d(1 * s, 1 * s, 6.5 * s),
                8 * s, 5 * s, 0.4 * s, "roof dome step", Color.FromArgb(130, 85, 55));
            n += BoxAt(doc, o + new Vector3d(2.5 * s, 1.8 * s, 6.9 * s),
                5 * s, 3.5 * s, 0.5 * s, "roof dome step", Color.FromArgb(140, 90, 60));
            return n;
        }

        // Generic: concentric soft steps around the massing.
        n += BoxAt(doc, o + new Vector3d(-0.35 * s, -0.35 * s, 1.2 * s),
            0.4 * s, 4 * s, 2.2 * s, "soft edge L", Color.FromArgb(100, 145, 190));
        n += BoxAt(doc, o + new Vector3d(6.5 * s, -0.35 * s, 1.2 * s),
            0.4 * s, 4 * s, 2.2 * s, "soft edge R", Color.FromArgb(100, 145, 190));
        n += BoxAt(doc, o + new Vector3d(1 * s, 0.5 * s, 3.8 * s),
            5 * s, 3.5 * s, 0.45 * s, "soft crown", Color.FromArgb(120, 160, 200));
        return n;
    }

    private static int ApplyAngularPass(RhinoDoc doc, Point3d o, double s, string kind)
    {
        var n = 0;
        n += BoxAt(doc, o + new Vector3d(0.2 * s, -0.2 * s, 1.5 * s),
            2.5 * s, 0.15 * s, 1.8 * s, "facet blade A", Color.FromArgb(60, 70, 90));
        n += BoxAt(doc, o + new Vector3d(3.5 * s, -0.25 * s, 2.0 * s),
            2.0 * s, 0.15 * s, 2.2 * s, "facet blade B", Color.FromArgb(80, 90, 110));
        n += BoxAt(doc, o + new Vector3d(1.5 * s, 0.3 * s, 4.2 * s),
            4 * s, 2.5 * s, 0.2 * s, "crystal cap", Color.FromArgb(200, 210, 220));
        if (kind == "car")
            n += BoxAt(doc, o + new Vector3d(-0.1 * s, 1.5 * s, 1.6 * s),
                0.3 * s, 3 * s, 0.9 * s, "angular nose", Color.FromArgb(40, 50, 70));
        return n;
    }

    /// <summary>Push clear glass / trim / body articulation onto named layers.</summary>
    private static int ApplyLayersPass(RhinoDoc doc, Point3d o, double s, string kind)
    {
        var n = 0;
        n += BoxAt(doc, o + new Vector3d(1.2 * s, -0.14 * s, 1.8 * s),
            1.6 * s, 0.12 * s, 1.1 * s, "window front", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(3.2 * s, -0.14 * s, 1.8 * s),
            1.6 * s, 0.12 * s, 1.1 * s, "window front", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(5.2 * s, -0.14 * s, 1.8 * s),
            1.6 * s, 0.12 * s, 1.1 * s, "window front", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(0.5 * s, 0.2 * s, 0.3 * s),
            0.2 * s, 3.5 * s, 0.25 * s, "side trim", Color.FromArgb(220, 220, 225));
        if (kind is "house" or "opera_house")
            n += BoxAt(doc, o + new Vector3d(-0.2 * s, -0.2 * s, 5.8 * s),
                9 * s, 7 * s, 0.35 * s, "roof plate", Color.FromArgb(120, 75, 55));
        if (kind == "car")
        {
            n += BoxAt(doc, o + new Vector3d(4.5 * s, 0.2 * s, 2.7 * s),
                4.5 * s, 0.1 * s, 1.0 * s, "window side glass", Color.FromArgb(90, 170, 220));
            n += BoxAt(doc, o + new Vector3d(4.5 * s, 5.9 * s, 2.7 * s),
                4.5 * s, 0.1 * s, 1.0 * s, "window side glass", Color.FromArgb(90, 170, 220));
        }
        return n;
    }

    private static string ResolveRefineBase(string kind, string refineVariant, string? keepVariant)
    {
        var keep = (keepVariant ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(keep) || keep.StartsWith("refine-", StringComparison.Ordinal))
            keep = DefaultStyle(kind);

        // Alternate cycles to a sibling design type (still the same kind).
        if (refineVariant.Contains("alt"))
            return AlternateStyle(kind, keep);

        return keep;
    }

    private static string DefaultStyle(string kind) =>
        kind switch
        {
            "car" => "sedan",
            "house" => "cottage",
            "opera_house" => "shell",
            "laptop" => "detailed",
            _ => "detailed",
        };

    private static string AlternateStyle(string kind, string current)
    {
        string[] options = kind switch
        {
            "car" => new[] { "sedan", "coupe", "suv", "hatch" },
            "house" => new[] { "cottage", "townhouse", "villa", "cabin", "barn" },
            "opera_house" => new[] { "shell", "flytower", "plaza", "foyer" },
            "laptop" => new[] { "detailed", "open", "closed" },
            _ => new[] { "detailed", "open", "closed" },
        };
        var idx = Array.FindIndex(options, x => string.Equals(x, current, StringComparison.OrdinalIgnoreCase));
        if (idx < 0) idx = 0;
        return options[(idx + 1) % options.Length];
    }

    private static int AddRefineDetail(RhinoDoc doc, Point3d o, double s, string kind)
    {
        var n = 0;
        if (kind == "car")
        {
            n += BoxAt(doc, o + new Vector3d(0.3 * s, -0.08 * s, 1.5 * s),
                13 * s, 0.12 * s, 0.18 * s, "side trim", Color.FromArgb(220, 220, 225));
            n += BoxAt(doc, o + new Vector3d(5.5 * s, 0.15 * s, 3.5 * s),
                3.2 * s, 5.5 * s, 0.12 * s, "roof rail", Color.FromArgb(40, 40, 45));
            n += BoxAt(doc, o + new Vector3d(4.2 * s, 0.4 * s, 2.6 * s),
                4.5 * s, 0.1 * s, 1.0 * s, "window side glass", Color.FromArgb(90, 170, 220));
            n += BoxAt(doc, o + new Vector3d(4.2 * s, 5.5 * s, 2.6 * s),
                4.5 * s, 0.1 * s, 1.0 * s, "window side glass", Color.FromArgb(90, 170, 220));
            return n;
        }

        if (kind is "house" or "opera_house")
        {
            for (var i = 0; i < 4; i++)
            {
                n += BoxAt(doc, o + new Vector3d((1.2 + i * 2.1) * s, -0.14 * s, 1.5 * s),
                    1.5 * s, 0.14 * s, 1.2 * s, "window front", Color.FromArgb(70, 155, 215));
                n += BoxAt(doc, o + new Vector3d((1.2 + i * 2.1) * s, -0.2 * s, 1.35 * s),
                    1.5 * s, 0.1 * s, 0.12 * s, "window sill", Color.FromArgb(180, 170, 155));
            }
            return n;
        }

        n += BoxAt(doc, o + new Vector3d(0.2 * s, -0.15 * s, 0.4 * s),
            2.2 * s, 0.12 * s, 0.35 * s, "edge break", Color.FromArgb(40, 60, 90));
        n += BoxAt(doc, o + new Vector3d(0.4 * s, 0.2 * s, 2.8 * s),
            1.6 * s, 1.2 * s, 0.08 * s, "surface panel", Color.FromArgb(100, 140, 190));
        return n;
    }

    private static int AddRefineHardware(RhinoDoc doc, Point3d o, double s, string kind)
    {
        var n = 0;
        if (kind == "car")
        {
            n += BoxAt(doc, o + new Vector3d(-0.15 * s, 0.8 * s, 1.4 * s),
                0.25 * s, 1.4 * s, 0.55 * s, "headlight L", Color.FromArgb(240, 240, 200));
            n += BoxAt(doc, o + new Vector3d(-0.15 * s, 3.8 * s, 1.4 * s),
                0.25 * s, 1.4 * s, 0.55 * s, "headlight R", Color.FromArgb(240, 240, 200));
            n += BoxAt(doc, o + new Vector3d(13.8 * s, 0.9 * s, 1.5 * s),
                0.25 * s, 1.2 * s, 0.4 * s, "taillight L", Color.FromArgb(200, 40, 40));
            n += BoxAt(doc, o + new Vector3d(13.8 * s, 3.9 * s, 1.5 * s),
                0.25 * s, 1.2 * s, 0.4 * s, "taillight R", Color.FromArgb(200, 40, 40));
            n += BoxAt(doc, o + new Vector3d(5.5 * s, -0.35 * s, 2.4 * s),
                0.9 * s, 0.35 * s, 0.25 * s, "side mirror", Color.FromArgb(30, 30, 35));
            n += BoxAt(doc, o + new Vector3d(5.5 * s, 6.0 * s, 2.4 * s),
                0.9 * s, 0.35 * s, 0.25 * s, "side mirror", Color.FromArgb(30, 30, 35));
            return n;
        }

        if (kind is "house" or "opera_house")
        {
            n += BoxAt(doc, o + new Vector3d(3.5 * s, -1.6 * s, 0),
                2.2 * s, 1.6 * s, 0.2 * s, "porch slab", Color.FromArgb(155, 150, 140));
            n += BoxAt(doc, o + new Vector3d(4.0 * s, -0.1 * s, 0.2 * s),
                1.2 * s, 0.14 * s, 2.4 * s, "door", Color.FromArgb(95, 55, 35));
            n += BoxAt(doc, o + new Vector3d(8.5 * s, 4 * s, 6.2 * s),
                0.7 * s, 0.7 * s, 1.8 * s, "chimney", Color.FromArgb(130, 90, 80));
            return n;
        }

        n += BoxAt(doc, o + new Vector3d(-0.2 * s, 1.2 * s, 0.6 * s),
            0.25 * s, 0.9 * s, 0.35 * s, "port A", Color.FromArgb(30, 30, 35));
        n += BoxAt(doc, o + new Vector3d(-0.2 * s, 2.4 * s, 0.6 * s),
            0.25 * s, 0.7 * s, 0.28 * s, "port B", Color.FromArgb(30, 30, 35));
        return n;
    }

    private static int BuildPhone(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var w = 3.0 * s;
        var d = 0.35 * s;
        var h = 6.2 * s;
        var bezel = 0.18 * s;
        n += BoxAt(doc, o, w, d, h, "phone body", Color.FromArgb(50, 55, 65));
        n += BoxAt(doc, o + new Vector3d(bezel, d * 0.35, bezel * 1.5),
            w - 2 * bezel, d * 0.25, h - 3 * bezel, "screen", Color.FromArgb(25, 90, 160));
        n += BoxAt(doc, o + new Vector3d(w * 0.35, d * 0.1, h - bezel * 0.9),
            w * 0.3, d * 0.5, 0.1 * s, "speaker", Color.FromArgb(30, 30, 35));
        if (v is "open" or "parts")
        {
            n += BoxAt(doc, o + new Vector3d(w + 0.8 * s, 0, 0), w * 0.9, 0.12 * s, h * 0.9,
                "back panel", Color.FromArgb(70, 75, 85));
            n += BoxAt(doc, o + new Vector3d(w + 0.8 * s, 0.3 * s, h * 0.55),
                w * 0.35, 0.2 * s, w * 0.35, "camera island", Color.FromArgb(40, 40, 48));
        }
        if (v != "compact")
            n += BoxAt(doc, o + new Vector3d(w * 0.15, -0.05 * s, h * 0.08),
                w * 0.7, 0.08 * s, 0.12 * s, "charging port", Color.FromArgb(20, 20, 25));
        return n;
    }

    private static int BuildHouse(RhinoDoc doc, Point3d o, double s, string v)
    {
        // Legacy aliases from older Suggest rows.
        if (v is "detailed" or "open") v = "villa";
        if (v is "closed" or "compact") v = "cottage";

        return v switch
        {
            "townhouse" => BuildTownhouse(doc, o, s),
            "villa" => BuildVilla(doc, o, s),
            "cabin" => BuildCabin(doc, o, s),
            "barn" => BuildBarn(doc, o, s),
            "parts" => BuildHouseParts(doc, o, s),
            _ => BuildCottage(doc, o, s), // cottage default
        };
    }

    private static int BuildCottage(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var w = 10 * s;
        var d = 7.5 * s;
        var wallH = 3.4 * s;
        n += BoxAt(doc, o + new Vector3d(-0.35 * s, -0.35 * s, -0.3 * s),
            w + 0.7 * s, d + 0.7 * s, 0.3 * s, "foundation", Color.FromArgb(115, 110, 100));
        n += BoxAt(doc, o, w, d, wallH, "walls", Color.FromArgb(220, 205, 175));
        // Window grid (readable cottage facade, not one flat band).
        foreach (var (x, z) in new[] { (0.12, 0.38), (0.38, 0.38), (0.64, 0.38) })
        {
            n += BoxAt(doc, o + new Vector3d(w * x, -0.12 * s, wallH * z),
                w * 0.18, 0.14 * s, wallH * 0.32, "window front", Color.FromArgb(70, 155, 215));
            n += BoxAt(doc, o + new Vector3d(w * x, -0.18 * s, wallH * z - 0.12 * s),
                w * 0.18, 0.1 * s, 0.1 * s, "window sill", Color.FromArgb(180, 170, 155));
        }
        // Side windows
        n += BoxAt(doc, o + new Vector3d(-0.12 * s, d * 0.25, wallH * 0.4),
            0.14 * s, d * 0.2, wallH * 0.28, "window side", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(w, d * 0.25, wallH * 0.4),
            0.14 * s, d * 0.2, wallH * 0.28, "window side", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(w * 0.42, -0.1 * s, 0.15 * s),
            w * 0.16, 0.14 * s, wallH * 0.55, "door", Color.FromArgb(95, 55, 35));
        n += BoxAt(doc, o + new Vector3d(w * 0.28, -2.0 * s, 0),
            w * 0.44, 2.0 * s, 0.2 * s, "porch slab", Color.FromArgb(155, 150, 140));
        n += BoxAt(doc, o + new Vector3d(w * 0.3, -0.35 * s, wallH * 0.55),
            w * 0.4, 0.35 * s, 0.12 * s, "porch roof", Color.FromArgb(120, 75, 55));
        n += BoxAt(doc, o + new Vector3d(-0.45 * s, -0.45 * s, wallH),
            w + 0.9 * s, d + 0.9 * s, 0.35 * s, "eave", Color.FromArgb(100, 70, 50));
        n += BoxAt(doc, o + new Vector3d(0, d * 0.28, wallH + 0.3 * s),
            w, d * 0.44, wallH * 0.9, "ridge mass", Color.FromArgb(130, 80, 55));
        n += BoxAt(doc, o + new Vector3d(w * 0.72, d * 0.4, wallH + 0.25 * s),
            0.55 * s, 0.55 * s, wallH * 0.75, "chimney", Color.FromArgb(135, 95, 85));
        return n;
    }

    private static int BuildTownhouse(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var w = 6.5 * s;
        var d = 10 * s;
        var story = 3.4 * s;
        n += BoxAt(doc, o + new Vector3d(-0.25 * s, -0.25 * s, -0.25 * s),
            w + 0.5 * s, d + 0.5 * s, 0.25 * s, "foundation", Color.FromArgb(105, 100, 95));
        for (var i = 0; i < 3; i++)
        {
            var z = i * story;
            n += BoxAt(doc, o + new Vector3d(0, 0, z), w, d, story * 0.9,
                i == 0 ? "ground floor" : $"upper floor {i}", Color.FromArgb(200 - i * 8, 190, 180));
            n += BoxAt(doc, o + new Vector3d(w * 0.12, -0.1 * s, z + story * 0.3),
                w * 0.3, 0.12 * s, story * 0.4, "window front", Color.FromArgb(65, 145, 205));
            n += BoxAt(doc, o + new Vector3d(w * 0.55, -0.1 * s, z + story * 0.3),
                w * 0.3, 0.12 * s, story * 0.4, "window front", Color.FromArgb(65, 145, 205));
        }
        n += BoxAt(doc, o + new Vector3d(w * 0.35, -0.08 * s, 0.1 * s),
            w * 0.3, 0.12 * s, story * 0.65, "door", Color.FromArgb(70, 45, 30));
        var roofZ = 3 * story * 0.9;
        n += BoxAt(doc, o + new Vector3d(-0.15 * s, -0.15 * s, roofZ),
            w + 0.3 * s, d + 0.3 * s, 0.45 * s, "roof plate", Color.FromArgb(85, 65, 55));
        return n;
    }

    private static int BuildVilla(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var w = 16 * s;
        var d = 10 * s;
        var story = 3.6 * s;
        n += BoxAt(doc, o + new Vector3d(-0.5 * s, -0.5 * s, -0.35 * s),
            w + 1 * s, d + 1 * s, 0.35 * s, "foundation", Color.FromArgb(120, 115, 105));
        n += BoxAt(doc, o, w * 0.62, d, story, "walls main", Color.FromArgb(225, 215, 195));
        n += BoxAt(doc, o + new Vector3d(w * 0.55, d * 0.15, 0),
            w * 0.45, d * 0.7, story * 0.85, "walls wing", Color.FromArgb(210, 200, 180));
        foreach (var (x, z) in new[] { (0.12, 0.35), (0.38, 0.35), (0.12, 1.15), (0.38, 1.15) })
        {
            n += BoxAt(doc, o + new Vector3d(w * x, -0.1 * s, story * z * 0.55),
                w * 0.14, 0.12 * s, story * 0.32, "window front", Color.FromArgb(75, 160, 220));
        }
        n += BoxAt(doc, o + new Vector3d(w * 0.25, -2.4 * s, 0),
            w * 0.22, 2.4 * s, 0.22 * s, "porch slab", Color.FromArgb(165, 160, 150));
        n += BoxAt(doc, o + new Vector3d(w * 0.28, -0.08 * s, 0.2 * s),
            w * 0.14, 0.12 * s, story * 0.55, "door", Color.FromArgb(100, 60, 40));
        n += BoxAt(doc, o + new Vector3d(-0.3 * s, -0.3 * s, story),
            w * 0.62 + 0.6 * s, d + 0.6 * s, 0.4 * s, "eave", Color.FromArgb(95, 70, 50));
        n += BoxAt(doc, o + new Vector3d(0, d * 0.3, story + 0.35 * s),
            w * 0.62, d * 0.35, story * 0.45, "ridge mass", Color.FromArgb(125, 80, 55));
        return n;
    }

    private static int BuildCabin(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var w = 11 * s;
        var d = 6.5 * s;
        var wallH = 2.8 * s;
        n += BoxAt(doc, o, w, d, wallH, "walls", Color.FromArgb(150, 110, 70));
        n += BoxAt(doc, o + new Vector3d(w * 0.2, -0.1 * s, wallH * 0.4),
            w * 0.2, 0.12 * s, wallH * 0.3, "window front", Color.FromArgb(90, 170, 210));
        n += BoxAt(doc, o + new Vector3d(w * 0.55, -0.1 * s, wallH * 0.4),
            w * 0.2, 0.12 * s, wallH * 0.3, "window front", Color.FromArgb(90, 170, 210));
        n += BoxAt(doc, o + new Vector3d(w * 0.42, -0.08 * s, 0.1 * s),
            w * 0.16, 0.12 * s, wallH * 0.6, "door", Color.FromArgb(80, 50, 30));
        n += BoxAt(doc, o + new Vector3d(-0.8 * s, -0.8 * s, wallH),
            w + 1.6 * s, d + 1.6 * s, 0.3 * s, "eave", Color.FromArgb(90, 60, 40));
        n += BoxAt(doc, o + new Vector3d(0, d * 0.2, wallH + 0.25 * s),
            w, d * 0.6, wallH * 0.95, "ridge mass", Color.FromArgb(110, 70, 45));
        return n;
    }

    private static int BuildBarn(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var w = 18 * s;
        var d = 8 * s;
        var wallH = 4.5 * s;
        n += BoxAt(doc, o, w, d, wallH, "walls", Color.FromArgb(160, 90, 55));
        n += BoxAt(doc, o + new Vector3d(w * 0.42, -0.1 * s, 0.2 * s),
            w * 0.16, 0.15 * s, wallH * 0.7, "door", Color.FromArgb(70, 45, 30));
        n += BoxAt(doc, o + new Vector3d(w * 0.15, -0.1 * s, wallH * 0.55),
            w * 0.12, 0.12 * s, wallH * 0.2, "window loft L", Color.FromArgb(80, 150, 200));
        n += BoxAt(doc, o + new Vector3d(w * 0.72, -0.1 * s, wallH * 0.55),
            w * 0.12, 0.12 * s, wallH * 0.2, "window loft R", Color.FromArgb(80, 150, 200));
        n += BoxAt(doc, o + new Vector3d(-0.5 * s, -0.5 * s, wallH),
            w + 1 * s, d + 1 * s, 0.35 * s, "eave", Color.FromArgb(85, 70, 55));
        n += BoxAt(doc, o + new Vector3d(0, d * 0.25, wallH + 0.3 * s),
            w, d * 0.5, wallH * 0.7, "ridge mass", Color.FromArgb(100, 75, 55));
        return n;
    }

    private static int BuildHouseParts(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var gap = 3.5 * s;
        n += BoxAt(doc, o, 8 * s, 6 * s, 3 * s, "walls panel", Color.FromArgb(220, 205, 175));
        n += BoxAt(doc, o + new Vector3d(gap + 8 * s, 0, 0),
            8 * s, 6 * s, 0.4 * s, "roof plate", Color.FromArgb(120, 75, 55));
        n += BoxAt(doc, o + new Vector3d(0, gap + 6 * s, 0),
            2.2 * s, 0.2 * s, 1.6 * s, "window unit", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(3 * s, gap + 6 * s, 0),
            2.2 * s, 0.2 * s, 1.6 * s, "window unit", Color.FromArgb(70, 155, 215));
        n += BoxAt(doc, o + new Vector3d(6 * s, gap + 6 * s, 0),
            1.4 * s, 0.2 * s, 2.4 * s, "door", Color.FromArgb(95, 55, 35));
        n += BoxAt(doc, o + new Vector3d(gap + 8 * s, gap + 6 * s, 0),
            5 * s, 4 * s, 0.3 * s, "foundation", Color.FromArgb(115, 110, 100));
        return n;
    }

    /// <summary>Opera / concert hall: shells + podium, not a residential box.</summary>
    private static int BuildOperaHouse(RhinoDoc doc, Point3d o, double s, string v)
    {
        if (v is "detailed" or "open") v = "shell";
        if (v is "closed" or "compact") v = "flytower";

        var n = 0;
        var podiumW = 28 * s;
        var podiumD = 18 * s;
        var podiumH = 2.2 * s;

        n += BoxAt(doc, o + new Vector3d(-1 * s, -1 * s, -0.4 * s),
            podiumW + 2 * s, podiumD + 2 * s, 0.4 * s, "foundation plaza", Color.FromArgb(140, 140, 135));
        n += BoxAt(doc, o, podiumW, podiumD, podiumH, "podium", Color.FromArgb(200, 195, 185));

        if (v == "parts")
        {
            n += BoxAt(doc, o + new Vector3d(0, podiumD + 3 * s, 0),
                10 * s, 8 * s, 6 * s, "shell mass A", Color.FromArgb(230, 225, 215));
            n += BoxAt(doc, o + new Vector3d(12 * s, podiumD + 3 * s, 0),
                8 * s, 6 * s, 8 * s, "shell mass B", Color.FromArgb(220, 215, 205));
            n += BoxAt(doc, o + new Vector3d(22 * s, podiumD + 3 * s, 0),
                6 * s, 6 * s, 14 * s, "fly tower", Color.FromArgb(180, 175, 165));
            n += BoxAt(doc, o + new Vector3d(0, podiumD + 14 * s, 0),
                14 * s, 3 * s, 4 * s, "foyer glass", Color.FromArgb(90, 170, 220));
            return n;
        }

        // Shell cluster (Sydney-like stacked wedges as boxes).
        if (v is "shell" or "plaza" or "foyer")
        {
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.15, podiumD * 0.25, podiumH),
                podiumW * 0.28, podiumD * 0.45, 9 * s, "shell mass A", Color.FromArgb(235, 232, 225));
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.38, podiumD * 0.3, podiumH),
                podiumW * 0.25, podiumD * 0.4, 11 * s, "shell mass B", Color.FromArgb(225, 222, 215));
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.58, podiumD * 0.35, podiumH),
                podiumW * 0.22, podiumD * 0.35, 8 * s, "shell mass C", Color.FromArgb(215, 212, 205));
        }

        if (v is "flytower" or "shell")
        {
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.72, podiumD * 0.2, podiumH),
                podiumW * 0.2, podiumD * 0.55, 16 * s, "fly tower", Color.FromArgb(170, 165, 155));
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.08, podiumD * 0.3, podiumH),
                podiumW * 0.35, podiumD * 0.4, 5 * s, "seating bowl", Color.FromArgb(190, 100, 90));
        }

        if (v is "plaza" or "foyer" or "shell")
        {
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.05, -4 * s, 0),
                podiumW * 0.9, 4 * s, 0.25 * s, "plaza approach", Color.FromArgb(150, 150, 145));
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.1, -0.2 * s, podiumH),
                podiumW * 0.55, 2.2 * s, 4.5 * s, "foyer glass", Color.FromArgb(85, 165, 220));
        }

        if (v == "foyer")
        {
            n += BoxAt(doc, o + new Vector3d(podiumW * 0.08, -1.5 * s, podiumH + 0.5 * s),
                podiumW * 0.7, 1.2 * s, 3.2 * s, "window curtain wall", Color.FromArgb(70, 155, 215));
        }

        // Entry doors on podium face.
        n += BoxAt(doc, o + new Vector3d(podiumW * 0.35, -0.12 * s, podiumH * 0.15),
            podiumW * 0.08, 0.15 * s, podiumH * 0.7, "door", Color.FromArgb(60, 40, 30));
        n += BoxAt(doc, o + new Vector3d(podiumW * 0.48, -0.12 * s, podiumH * 0.15),
            podiumW * 0.08, 0.15 * s, podiumH * 0.7, "door", Color.FromArgb(60, 40, 30));

        return n;
    }

    private static int BuildTower(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var levels = v == "compact" ? 6 : (v == "parts" ? 4 : 10);
        var w = 4.5 * s;
        var d = 4.5 * s;
        var story = 3.2 * s;
        n += BoxAt(doc, o + new Vector3d(-0.6 * s, -0.6 * s, -0.4 * s),
            w + 1.2 * s, d + 1.2 * s, 0.4 * s, "plaza", Color.FromArgb(130, 130, 125));
        for (var i = 0; i < levels; i++)
        {
            var shrink = i > levels * 0.6 ? 0.85 : 1.0;
            var inset = (1.0 - shrink) * 0.5 * w;
            n += BoxAt(doc, o + new Vector3d(inset, inset, i * story),
                w * shrink, d * shrink, story * 0.92,
                $"level {i + 1}", Color.FromArgb(180 + (i % 3) * 15, 190, 205));
        }
        if (v is "open" or "detailed")
            n += BoxAt(doc, o + new Vector3d(w * 0.35, w * 0.35, levels * story),
                w * 0.3, d * 0.3, story * 0.8, "crown", Color.FromArgb(220, 210, 180));
        return n;
    }

    private static int BuildChair(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var seatW = 1.8 * s;
        var seatD = 1.7 * s;
        var seatH = 1.7 * s;
        var leg = 0.18 * s;
        n += BoxAt(doc, o + new Vector3d(0, 0, seatH), seatW, seatD, 0.2 * s, "seat", Color.FromArgb(160, 120, 80));
        n += BoxAt(doc, o + new Vector3d(0, seatD - 0.2 * s, seatH + 0.2 * s),
            seatW, 0.2 * s, 2.0 * s, "back", Color.FromArgb(150, 110, 70));
        foreach (var (x, y) in new[] { (0.0, 0.0), (seatW - leg, 0.0), (0.0, seatD - leg), (seatW - leg, seatD - leg) })
            n += BoxAt(doc, o + new Vector3d(x, y, 0), leg, leg, seatH, "leg", Color.FromArgb(90, 70, 50));
        if (v is "open" or "detailed")
        {
            n += BoxAt(doc, o + new Vector3d(-0.15 * s, 0.2 * s, seatH + 0.15 * s),
                0.2 * s, seatD * 0.6, 0.35 * s, "arm L", Color.FromArgb(140, 100, 65));
            n += BoxAt(doc, o + new Vector3d(seatW - 0.05 * s, 0.2 * s, seatH + 0.15 * s),
                0.2 * s, seatD * 0.6, 0.35 * s, "arm R", Color.FromArgb(140, 100, 65));
        }
        return n;
    }

    private static int BuildDesk(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var w = 6.0 * s;
        var d = 3.0 * s;
        var h = 2.8 * s;
        n += BoxAt(doc, o + new Vector3d(0, 0, h), w, d, 0.2 * s, "desktop", Color.FromArgb(170, 140, 100));
        n += BoxAt(doc, o, 0.25 * s, d, h, "leg L", Color.FromArgb(90, 90, 95));
        n += BoxAt(doc, o + new Vector3d(w - 0.25 * s, 0, 0), 0.25 * s, d, h, "leg R", Color.FromArgb(90, 90, 95));
        if (v != "compact")
            n += BoxAt(doc, o + new Vector3d(0.3 * s, 0.15 * s, 0.3 * s),
                w * 0.35, d * 0.7, h * 0.55, "drawer pedestal", Color.FromArgb(120, 115, 110));
        if (v is "open" or "parts")
            n += BoxAt(doc, o + new Vector3d(w * 0.45, d * 0.2, h + 0.2 * s),
                2.2 * s, 1.4 * s, 0.15 * s, "monitor stand", Color.FromArgb(60, 60, 65));
        return n;
    }

    private static int BuildTable(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var w = 5.5 * s;
        var d = 3.2 * s;
        var h = 2.7 * s;
        n += BoxAt(doc, o + new Vector3d(0, 0, h), w, d, 0.18 * s, "tabletop", Color.FromArgb(180, 150, 110));
        if (v == "compact")
            n += BoxAt(doc, o + new Vector3d(w * 0.45, d * 0.45, 0), 0.35 * s, 0.35 * s, h, "pedestal", Color.FromArgb(100, 80, 60));
        else
        {
            foreach (var (x, y) in new[] { (0.2 * s, 0.2 * s), (w - 0.4 * s, 0.2 * s), (0.2 * s, d - 0.4 * s), (w - 0.4 * s, d - 0.4 * s) })
                n += BoxAt(doc, o + new Vector3d(x, y, 0), 0.22 * s, 0.22 * s, h, "leg", Color.FromArgb(95, 75, 55));
        }
        return n;
    }

    private static int BuildCar(RhinoDoc doc, Point3d o, double s, string v)
    {
        // Legacy aliases from older Suggest / refine rows.
        if (v is "detailed" or "open") v = "sedan";
        if (v is "closed" or "compact") v = "coupe";

        return v switch
        {
            "coupe" => BuildCarBody(doc, o, s, style: "coupe"),
            "suv" => BuildCarBody(doc, o, s, style: "suv"),
            "hatch" => BuildCarBody(doc, o, s, style: "hatch"),
            "parts" => BuildCarParts(doc, o, s),
            _ => BuildCarBody(doc, o, s, style: "sedan"),
        };
    }

    private static int BuildCarBody(RhinoDoc doc, Point3d o, double s, string style)
    {
        var n = 0;
        // Proportions by body type (readable silhouettes, not one generic box).
        double L = 14.5 * s, W = 6.2 * s, ride = 0.85 * s, bodyH = 1.55 * s;
        double cabinX = 0.30, cabinL = 0.42, cabinH = 1.25 * s, glassInset = 0.35 * s;
        if (style == "coupe")
        {
            L = 15.2 * s;
            cabinX = 0.38;
            cabinL = 0.32;
            cabinH = 1.05 * s;
            bodyH = 1.45 * s;
        }
        else if (style == "suv")
        {
            L = 15.0 * s;
            W = 6.6 * s;
            ride = 1.05 * s;
            bodyH = 1.85 * s;
            cabinX = 0.28;
            cabinL = 0.48;
            cabinH = 1.55 * s;
        }
        else if (style == "hatch")
        {
            L = 12.5 * s;
            cabinX = 0.32;
            cabinL = 0.48;
            cabinH = 1.35 * s;
        }

        var bodyColor = style == "suv"
            ? Color.FromArgb(55, 95, 70)
            : style == "coupe"
                ? Color.FromArgb(150, 35, 40)
                : Color.FromArgb(35, 85, 160);

        // Lower body / rocker
        n += BoxAt(doc, o + new Vector3d(0, 0, ride), L, W, bodyH * 0.55, "body lower", bodyColor);
        // Upper body / belt
        n += BoxAt(doc, o + new Vector3d(0.15 * s, 0.12 * s, ride + bodyH * 0.5),
            L - 0.3 * s, W - 0.24 * s, bodyH * 0.5, "body upper", bodyColor);
        // Hood (front deck)
        n += BoxAt(doc, o + new Vector3d(0.2 * s, 0.25 * s, ride + bodyH * 0.85),
            L * cabinX - 0.3 * s, W - 0.5 * s, 0.22 * s, "hood", Color.FromArgb(
                Math.Max(0, bodyColor.R - 15), Math.Max(0, bodyColor.G - 15), Math.Max(0, bodyColor.B - 10)));
        // Cabin greenhouse
        n += BoxAt(doc, o + new Vector3d(L * cabinX, 0.25 * s, ride + bodyH),
            L * cabinL, W - 0.5 * s, cabinH, "cabin", Color.FromArgb(
                Math.Min(255, bodyColor.R + 20), Math.Min(255, bodyColor.G + 20), Math.Min(255, bodyColor.B + 15)));
        // Windshield + rear glass + side glass (ORWD::windows)
        n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.1 * s, glassInset, ride + bodyH + 0.15 * s),
            0.2 * s, W - 2 * glassInset, cabinH * 0.75, "windshield glass", Color.FromArgb(90, 170, 220));
        n += BoxAt(doc, o + new Vector3d(L * (cabinX + cabinL) - 0.3 * s, glassInset, ride + bodyH + 0.15 * s),
            0.2 * s, W - 2 * glassInset, cabinH * 0.7, "rear glass", Color.FromArgb(80, 160, 210));
        n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.35 * s, 0.15 * s, ride + bodyH + 0.2 * s),
            L * cabinL - 0.7 * s, 0.12 * s, cabinH * 0.65, "window side glass", Color.FromArgb(90, 170, 220));
        n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.35 * s, W - 0.27 * s, ride + bodyH + 0.2 * s),
            L * cabinL - 0.7 * s, 0.12 * s, cabinH * 0.65, "window side glass", Color.FromArgb(90, 170, 220));
        // Bumper + grille
        n += BoxAt(doc, o + new Vector3d(-0.2 * s, 0.2 * s, ride + 0.15 * s),
            0.35 * s, W - 0.4 * s, bodyH * 0.45, "bumper front", Color.FromArgb(40, 40, 45));
        n += BoxAt(doc, o + new Vector3d(-0.05 * s, W * 0.28, ride + bodyH * 0.45),
            0.2 * s, W * 0.44, bodyH * 0.28, "grille", Color.FromArgb(25, 25, 28));
        n += BoxAt(doc, o + new Vector3d(L - 0.15 * s, 0.2 * s, ride + 0.15 * s),
            0.35 * s, W - 0.4 * s, bodyH * 0.4, "bumper rear", Color.FromArgb(40, 40, 45));
        // Lights
        n += BoxAt(doc, o + new Vector3d(-0.12 * s, 0.35 * s, ride + bodyH * 0.55),
            0.22 * s, 1.1 * s, 0.45 * s, "headlight L", Color.FromArgb(245, 245, 210));
        n += BoxAt(doc, o + new Vector3d(-0.12 * s, W - 1.45 * s, ride + bodyH * 0.55),
            0.22 * s, 1.1 * s, 0.45 * s, "headlight R", Color.FromArgb(245, 245, 210));
        n += BoxAt(doc, o + new Vector3d(L - 0.1 * s, 0.4 * s, ride + bodyH * 0.55),
            0.2 * s, 1.0 * s, 0.35 * s, "taillight L", Color.FromArgb(210, 40, 40));
        n += BoxAt(doc, o + new Vector3d(L - 0.1 * s, W - 1.4 * s, ride + bodyH * 0.55),
            0.2 * s, 1.0 * s, 0.35 * s, "taillight R", Color.FromArgb(210, 40, 40));
        // Mirrors
        n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.2 * s, -0.35 * s, ride + bodyH + 0.35 * s),
            0.7 * s, 0.35 * s, 0.22 * s, "side mirror", Color.FromArgb(30, 30, 35));
        n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.2 * s, W, ride + bodyH + 0.35 * s),
            0.7 * s, 0.35 * s, 0.22 * s, "side mirror", Color.FromArgb(30, 30, 35));
        // Wheels + hubs
        var wheel = 1.15 * s;
        var tireY = new[] { -0.12 * s, W - wheel + 0.12 * s };
        var tireX = new[] { L * 0.18, L * 0.78 };
        if (style == "hatch") tireX[1] = L * 0.74;
        foreach (var x in tireX)
        foreach (var y in tireY)
        {
            n += BoxAt(doc, o + new Vector3d(x, y, 0), wheel, wheel * 0.55, wheel, "wheel", Color.FromArgb(25, 25, 28));
            n += BoxAt(doc, o + new Vector3d(x + 0.25 * s, y + 0.08 * s, 0.25 * s),
                wheel * 0.55, wheel * 0.35, wheel * 0.55, "wheel hub", Color.FromArgb(160, 160, 165));
        }
        if (style == "suv")
        {
            n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.3 * s, 0.2 * s, ride + bodyH + cabinH),
                L * cabinL - 0.6 * s, 0.12 * s, 0.12 * s, "roof rail", Color.FromArgb(40, 40, 45));
            n += BoxAt(doc, o + new Vector3d(L * cabinX + 0.3 * s, W - 0.32 * s, ride + bodyH + cabinH),
                L * cabinL - 0.6 * s, 0.12 * s, 0.12 * s, "roof rail", Color.FromArgb(40, 40, 45));
        }
        return n;
    }

    private static int BuildCarParts(RhinoDoc doc, Point3d o, double s)
    {
        var n = 0;
        var gap = 4 * s;
        n += BoxAt(doc, o, 10 * s, 5 * s, 1.4 * s, "body lower", Color.FromArgb(35, 85, 160));
        n += BoxAt(doc, o + new Vector3d(gap + 10 * s, 0, 0),
            6 * s, 5 * s, 1.2 * s, "cabin", Color.FromArgb(55, 110, 175));
        n += BoxAt(doc, o + new Vector3d(0, gap + 5 * s, 0),
            5 * s, 0.2 * s, 1.2 * s, "windshield glass", Color.FromArgb(90, 170, 220));
        n += BoxAt(doc, o + new Vector3d(6 * s, gap + 5 * s, 0),
            1.2 * s, 0.7 * s, 1.2 * s, "wheel", Color.FromArgb(25, 25, 28));
        n += BoxAt(doc, o + new Vector3d(8.5 * s, gap + 5 * s, 0),
            1.2 * s, 0.7 * s, 1.2 * s, "wheel", Color.FromArgb(25, 25, 28));
        n += BoxAt(doc, o + new Vector3d(gap + 10 * s, gap + 5 * s, 0),
            4 * s, 1.2 * s, 0.4 * s, "bumper front", Color.FromArgb(40, 40, 45));
        return n;
    }

    private static int BuildMug(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var r = 1.4 * s;
        n += BoxAt(doc, o, r * 2, r * 2, 2.8 * s, "cup body", Color.FromArgb(230, 230, 225));
        n += BoxAt(doc, o + new Vector3d(0.25 * s, 0.25 * s, 2.4 * s),
            r * 1.6, r * 1.6, 0.25 * s, "rim", Color.FromArgb(210, 210, 205));
        n += BoxAt(doc, o + new Vector3d(r * 2 - 0.1 * s, r * 0.55, 0.8 * s),
            0.7 * s, 0.25 * s, 1.2 * s, "handle", Color.FromArgb(200, 200, 195));
        if (v is "open" or "parts")
            n += BoxAt(doc, o + new Vector3d(r * 2.8, 0, 0), r * 1.8, r * 1.8, 0.2 * s, "saucer", Color.FromArgb(240, 240, 235));
        return n;
    }

    private static int BuildDoor(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        n += BoxAt(doc, o, 3.2 * s, 0.25 * s, 7.5 * s, "door leaf", Color.FromArgb(120, 80, 45));
        n += BoxAt(doc, o + new Vector3d(-0.25 * s, -0.05 * s, 0), 3.7 * s, 0.35 * s, 7.8 * s, "frame", Color.FromArgb(90, 70, 50));
        n += BoxAt(doc, o + new Vector3d(2.5 * s, -0.15 * s, 3.4 * s), 0.45 * s, 0.35 * s, 0.2 * s, "knob", Color.FromArgb(200, 170, 80));
        if (v is "open" or "detailed")
            n += BoxAt(doc, o + new Vector3d(0.4 * s, -0.02 * s, 4.5 * s), 2.4 * s, 0.08 * s, 1.8 * s, "glazing", Color.FromArgb(160, 200, 230));
        return n;
    }

    private static int BuildStairs(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var steps = v == "compact" ? 5 : 8;
        var tread = 1.1 * s;
        var rise = 0.7 * s;
        var width = 4.0 * s;
        for (var i = 0; i < steps; i++)
            n += BoxAt(doc, o + new Vector3d(i * tread, 0, i * rise),
                tread * 1.05, width, rise, $"tread {i + 1}", Color.FromArgb(150, 145, 135));
        if (v is "open" or "detailed")
            n += BoxAt(doc, o + new Vector3d(0, -0.2 * s, 0), steps * tread, 0.2 * s, steps * rise,
                "stringer", Color.FromArgb(110, 105, 95));
        return n;
    }

    private static int BuildPavilion(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var w = 10 * s;
        var d = 8 * s;
        var col = 0.35 * s;
        var h = 4.5 * s;
        n += BoxAt(doc, o + new Vector3d(-0.5 * s, -0.5 * s, -0.25 * s),
            w + s, d + s, 0.25 * s, "deck", Color.FromArgb(140, 135, 120));
        foreach (var (x, y) in new[] { (0.0, 0.0), (w - col, 0.0), (0.0, d - col), (w - col, d - col) })
            n += BoxAt(doc, o + new Vector3d(x, y, 0), col, col, h, "column", Color.FromArgb(200, 195, 185));
        n += BoxAt(doc, o + new Vector3d(-0.4 * s, -0.4 * s, h),
            w + 0.8 * s, d + 0.8 * s, 0.35 * s, "roof plate", Color.FromArgb(80, 90, 100));
        if (v is "open" or "detailed")
            n += BoxAt(doc, o + new Vector3d(w * 0.2, -0.1 * s, 0),
                w * 0.6, 0.15 * s, h * 0.7, "screen wall", Color.FromArgb(170, 180, 190));
        return n;
    }

    private static int BuildBridge(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var L = 24 * s;
        var W = 5 * s;
        n += BoxAt(doc, o + new Vector3d(0, 0, 3 * s), L, W, 0.5 * s, "deck", Color.FromArgb(120, 120, 125));
        n += BoxAt(doc, o + new Vector3d(L * 0.15, W * 0.35, 0), 1.2 * s, 1.2 * s, 3 * s, "pier L", Color.FromArgb(100, 100, 105));
        n += BoxAt(doc, o + new Vector3d(L * 0.75, W * 0.35, 0), 1.2 * s, 1.2 * s, 3 * s, "pier R", Color.FromArgb(100, 100, 105));
        if (v != "compact")
        {
            n += BoxAt(doc, o + new Vector3d(0, -0.2 * s, 3.5 * s), L, 0.2 * s, 1.0 * s, "rail L", Color.FromArgb(70, 70, 75));
            n += BoxAt(doc, o + new Vector3d(0, W, 3.5 * s), L, 0.2 * s, 1.0 * s, "rail R", Color.FromArgb(70, 70, 75));
        }
        return n;
    }

    private static int BuildSlab(RhinoDoc doc, Point3d o, double s, string v)
    {
        var n = 0;
        var t = v == "compact" ? 0.25 * s : 0.5 * s;
        n += BoxAt(doc, o, 12 * s, 8 * s, t, "slab", Color.FromArgb(160, 160, 155));
        if (v is "open" or "detailed")
            n += BoxAt(doc, o + new Vector3d(1 * s, 1 * s, t), 4 * s, 3 * s, 2.5 * s, "plinth mass", Color.FromArgb(140, 145, 150));
        return n;
    }

    /// <summary>Unknown brief: articulated starter massing with readable parts.</summary>
    private static int BuildGeneric(RhinoDoc doc, Point3d o, double s, string v, string intent)
    {
        var n = 0;
        var hash = Math.Abs(intent.GetHashCode());
        var w = (8 + hash % 5) * s;
        var d = (5 + hash % 4) * s;
        var h = (3 + hash % 4) * s;
        n += BoxAt(doc, o, w, d, h * 0.55, "primary mass", Color.FromArgb(90, 140, 200));
        n += BoxAt(doc, o + new Vector3d(w * 0.15, d * 0.1, h * 0.55),
            w * 0.55, d * 0.7, h * 0.45, "secondary mass", Color.FromArgb(70, 115, 175));
        n += BoxAt(doc, o + new Vector3d(w * 0.75, d * 0.2, h * 0.55),
            w * 0.2, d * 0.35, h * 0.7, "accent", Color.FromArgb(220, 160, 70));
        if (v is "open" or "parts")
        {
            n += BoxAt(doc, o + new Vector3d(w + 1.5 * s, 0, 0),
                w * 0.4, d * 0.5, h * 0.35, "satellite A", Color.FromArgb(120, 160, 200));
            n += BoxAt(doc, o + new Vector3d(w + 1.5 * s, d * 0.6, 0),
                w * 0.35, d * 0.35, h * 0.55, "satellite B", Color.FromArgb(100, 140, 180));
        }
        if (v == "detailed")
            n += BoxAt(doc, o + new Vector3d(w * 0.2, -0.12 * s, h * 0.2),
                w * 0.25, 0.15 * s, h * 0.25, "aperture", Color.FromArgb(40, 60, 90));
        return n;
    }

    private static int BoxAt(
        RhinoDoc doc,
        Point3d min,
        double sx,
        double sy,
        double sz,
        string name,
        Color color)
    {
        if (sx <= 0 || sy <= 0 || sz <= 0) return 0;
        var bb = new BoundingBox(min, min + new Vector3d(sx, sy, sz));
        var layer = InferLayerName(name);
        var layerColor = LayerColor(layer, color);
        return AddTaggedBox(doc, bb, $"ORWD · {name}", layerColor, layer) ? 1 : 0;
    }

    /// <summary>
    /// Map part names to layers so isolation / recreate is easy
    /// (e.g. windows on ORWD::windows with glass-blue).
    /// </summary>
    private static string InferLayerName(string partName)
    {
        var n = (partName ?? "").ToLowerInvariant();
        if (ContainsAny(n, "window", "glaz", "glass", "display", "screen", "curtain wall", "foyer glass", "windshield"))
            return "ORWD::windows";
        if (ContainsAny(n, "door"))
            return "ORWD::doors";
        if (ContainsAny(n, "wheel", "hub", "tire"))
            return "ORWD::wheels";
        if (ContainsAny(n, "headlight", "taillight", "grille", "bumper", "mirror", "trim", "rail",
                "facet", "blade", "crystal", "arch", "shoulder", "dome", "soft edge", "soft crown"))
            return "ORWD::trim";
        if (ContainsAny(n, "shell mass", "fly tower", "seating bowl"))
            return "ORWD::shells";
        if (ContainsAny(n, "roof", "eave", "ridge", "chimney", "hood"))
            return "ORWD::roof";
        if (ContainsAny(n, "found", "plaza", "podium", "pad", "garage"))
            return "ORWD::foundation";
        if (ContainsAny(n, "porch", "deck", "approach", "stair", "tread"))
            return "ORWD::deck";
        if (ContainsAny(n, "body", "cabin"))
            return "ORWD::body";
        if (ContainsAny(n, "structure", "column", "pier"))
            return "ORWD::structure";
        return "ORWD::walls";
    }

    private static Color LayerColor(string layer, Color fallback) =>
        layer switch
        {
            "ORWD::windows" => Color.FromArgb(70, 155, 215),
            "ORWD::doors" => Color.FromArgb(95, 55, 35),
            "ORWD::roof" => Color.FromArgb(120, 75, 55),
            "ORWD::shells" => Color.FromArgb(235, 232, 225),
            "ORWD::foundation" => Color.FromArgb(115, 110, 100),
            "ORWD::deck" => Color.FromArgb(155, 150, 140),
            "ORWD::structure" => Color.FromArgb(170, 165, 155),
            "ORWD::wheels" => Color.FromArgb(30, 30, 35),
            "ORWD::trim" => Color.FromArgb(200, 200, 195),
            "ORWD::body" => Color.FromArgb(40, 90, 160),
            "ORWD::walls" => Color.FromArgb(220, 205, 175),
            _ => fallback,
        };

    private static int EnsureLayer(RhinoDoc doc, string layerName, Color color)
    {
        var existing = doc.Layers.FindName(layerName);
        if (existing is not null)
        {
            if (existing.Color.ToArgb() != color.ToArgb())
            {
                existing.Color = color;
                doc.Layers.Modify(existing, existing.Index, quiet: true);
            }
            return existing.Index;
        }

        var layer = new Layer
        {
            Name = layerName,
            Color = color,
        };
        var idx = doc.Layers.Add(layer);
        return idx >= 0 ? idx : doc.Layers.CurrentLayerIndex;
    }

    private static bool AddTaggedBox(
        RhinoDoc doc, BoundingBox bb, string name, Color color, string layerName)
    {
        if (!bb.IsValid) return false;
        var box = new Box(bb);
        var brep = box.ToBrep();
        if (brep is null) return false;
        var layerIndex = EnsureLayer(doc, layerName, color);
        var attrs = new ObjectAttributes
        {
            Name = name,
            LayerIndex = layerIndex,
            ColorSource = ObjectColorSource.ColorFromLayer,
            ObjectColor = color,
        };
        attrs.SetUserString(AttrKey, "1");
        var id = doc.Objects.AddBrep(brep, attrs);
        return id != Guid.Empty;
    }
}
