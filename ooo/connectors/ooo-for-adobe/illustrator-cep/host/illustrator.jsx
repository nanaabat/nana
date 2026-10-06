#target illustrator

/*
 * Dood for Illustrator - ExtendScript host side (ES3: no JSON, no Array.map).
 *
 * Contract with the panel (client/js/panel.js):
 *   - Every function returns a JSON string.
 *   - doodScan() never mutates geometry. It may write an identity note on an
 *     item only when Illustrator gives us no uuid or a duplicate copied a note.
 *   - Preview (Echo stage) never touches Working items except `hidden`.
 *     Preview shows tagged duplicates on the __DOOD_PREVIEW__ layer.
 *   - Only doodLandApply() writes Working geometry.
 */

var DOOD_PREVIEW_LAYER = "__DOOD_PREVIEW__";
var DOOD_PREVIEW_NOTE = "dood:preview";
var DOOD_DOC_LAYER_NAME = "__OOO_ECHO_DOC__";
var DOOD_DOC_MARKER = "OOO_DOC:";
var DOOD_VAULT_MARKER = "OOO_VAULT:";
var DOOD_NOTE_PREFIX = "ooo:id:";

/* ---------- JSON (ES3) ---------- */

function doodJson(obj) {
  function esc(s) {
    return String(s)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  }
  if (obj === null || obj === undefined) return "null";
  if (typeof obj === "boolean") return String(obj);
  if (typeof obj === "number") return isFinite(obj) ? String(obj) : "null";
  if (typeof obj === "string") return '"' + esc(obj) + '"';
  if (obj instanceof Array) {
    var items = [];
    for (var i = 0; i < obj.length; i++) items.push(doodJson(obj[i]));
    return "[" + items.join(",") + "]";
  }
  var parts = [];
  for (var k in obj) {
    if (!obj.hasOwnProperty(k)) continue;
    parts.push('"' + esc(k) + '":' + doodJson(obj[k]));
  }
  return "{" + parts.join(",") + "}";
}

function doodParse(json) {
  try {
    return eval("(" + json + ")");
  } catch (e) {
    return null;
  }
}

function doodErr(e) {
  return doodJson({ error: String(e && e.message ? e.message : e) });
}

function doodRound(v, places) {
  var f = Math.pow(10, places || 3);
  return Math.round(Number(v) * f) / f;
}

/* ---------- Esi config (fallback when Node is unavailable) ---------- */

function doodReadEsiConfig() {
  try {
    var home = Folder("~").fsName;
    var paths = [home + "/.esi/config.json", home + "\\.esi\\config.json"];
    for (var i = 0; i < paths.length; i++) {
      var f = new File(paths[i]);
      if (!f.exists) continue;
      f.encoding = "UTF-8";
      f.open("r");
      var txt = f.read();
      f.close();
      if (txt && txt.length > 0) return txt;
    }
    return doodJson({ error: "no_config" });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Document identity ---------- */

function doodMintDocInstanceId() {
  return "doc_" + String(new Date().getTime()) + "_" + String(Math.round(Math.random() * 1e9));
}

function doodReadDocInstanceId(doc) {
  try {
    for (var li = 0; li < doc.layers.length; li++) {
      var layer = doc.layers[li];
      if (layer.name !== DOOD_DOC_LAYER_NAME) continue;
      for (var i = 0; i < layer.textFrames.length; i++) {
        var text = String(layer.textFrames[i].contents || "");
        if (text.indexOf(DOOD_DOC_MARKER) === 0) return text.slice(DOOD_DOC_MARKER.length);
      }
    }
  } catch (e) {}
  return null;
}

function doodReadEmbeddedVaultId(doc) {
  try {
    for (var li = 0; li < doc.layers.length; li++) {
      var layer = doc.layers[li];
      if (layer.name !== DOOD_DOC_LAYER_NAME) continue;
      for (var i = 0; i < layer.textFrames.length; i++) {
        var text = String(layer.textFrames[i].contents || "");
        if (text.indexOf(DOOD_VAULT_MARKER) === 0) return text.slice(DOOD_VAULT_MARKER.length);
      }
    }
  } catch (e) {}
  return null;
}

function doodWriteLayerMarker(doc, markerPrefix, value) {
  var layer = doodEnsureDocLayer(doc);
  var wasLocked = layer.locked;
  layer.locked = false;
  var found = null;
  try {
    for (var i = 0; i < layer.textFrames.length; i++) {
      var text = String(layer.textFrames[i].contents || "");
      if (text.indexOf(markerPrefix) === 0) {
        found = layer.textFrames[i];
        break;
      }
    }
  } catch (e0) {}
  if (!found) {
    found = layer.textFrames.add();
    try {
      found.hidden = true;
    } catch (e2) {}
  }
  found.contents = markerPrefix + String(value || "");
  layer.locked = wasLocked;
}

function doodStampEmbeddedVault(vaultId) {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    if (!vaultId) return doodJson({ error: "no_vault" });
    doodWriteLayerMarker(app.activeDocument, DOOD_VAULT_MARKER, vaultId);
    return doodJson({ ok: true, vault_id: String(vaultId) });
  } catch (e) {
    return doodErr(e);
  }
}

function doodEnsureDocLayer(doc) {
  for (var i = 0; i < doc.layers.length; i++) {
    if (doc.layers[i].name === DOOD_DOC_LAYER_NAME) return doc.layers[i];
  }
  var layer = doc.layers.add();
  layer.name = DOOD_DOC_LAYER_NAME;
  try {
    layer.visible = false;
    layer.locked = true;
    layer.printable = false;
  } catch (e2) {}
  return layer;
}

function doodBindDocInstance() {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var instanceId = doodReadDocInstanceId(doc);
    if (!instanceId) {
      instanceId = doodMintDocInstanceId();
      var layer = doodEnsureDocLayer(doc);
      var wasLocked = layer.locked;
      layer.locked = false;
      var tf = layer.textFrames.add();
      tf.contents = DOOD_DOC_MARKER + instanceId;
      try {
        tf.hidden = true;
      } catch (e2) {}
      layer.locked = wasLocked;
    }
    return doodJson({ instance_id: instanceId, key: "unsaved:" + doc.name + ":" + instanceId, name: doc.name, saved: doc.saved });
  } catch (e) {
    return doodErr(e);
  }
}

function doodGetDocInfo() {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var info = { name: doc.name, saved: doc.saved, documents: app.documents.length };
    try {
      if (doc.fullName) info.path = doc.fullName.fsName;
    } catch (e2) {}
    if (info.path) {
      info.key = info.path;
    } else {
      var instanceId = doodReadDocInstanceId(doc);
      if (instanceId) {
        info.instance_id = instanceId;
        info.key = "unsaved:" + doc.name + ":" + instanceId;
      }
    }
    try {
      info.artboards = doc.artboards.length;
    } catch (e3) {}
    var vaultId = doodReadEmbeddedVaultId(doc);
    if (vaultId) info.vault_id = vaultId;
    return doodJson(info);
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Anchors next to the .ai (saved documents) ---------- */

function doodAnchorPath(docPath) {
  var file = new File(docPath);
  return file.parent.fsName + "/.ooo/" + file.name + ".json";
}

function doodCompanionBindPath(docPath) {
  var file = new File(docPath);
  return file.parent.fsName + "/" + file.name + ".ooo.json";
}

function doodTvAnchorPath(docPath) {
  var file = new File(docPath);
  return file.parent.fsName + "/.tv/" + file.name + ".json";
}

function doodReadAnchorFile(path) {
  try {
    var f = new File(path);
    if (!f.exists) return "";
    f.encoding = "UTF-8";
    f.open("r");
    var txt = f.read();
    f.close();
    return txt;
  } catch (e) {
    return "";
  }
}

function doodReadAnchor(docPath) {
  var txt = doodReadAnchorFile(doodCompanionBindPath(docPath));
  if (txt) return txt;
  txt = doodReadAnchorFile(doodTvAnchorPath(docPath));
  if (txt) return txt;
  return doodReadAnchorFile(doodAnchorPath(docPath));
}

function doodWriteAnchor(docPath, jsonStr) {
  try {
    var file = new File(docPath);
    var oooDir = new Folder(file.parent.fsName + "/.ooo");
    if (!oooDir.exists) oooDir.create();
    var anchorFile = new File(oooDir.fsName + "/" + file.name + ".json");
    anchorFile.encoding = "UTF-8";
    anchorFile.open("w");
    anchorFile.write(jsonStr);
    anchorFile.close();
    return doodJson({ ok: true });
  } catch (e) {
    return doodErr(e);
  }
}

function doodDeleteAnchor(docPath) {
  try {
    var f = new File(doodAnchorPath(docPath));
    if (f.exists) f.remove();
    return doodJson({ ok: true });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Item identity ---------- */

function doodIsTrackableType(typeName) {
  return (
    typeName === "PathItem" ||
    typeName === "CompoundPathItem" ||
    typeName === "TextFrame" ||
    typeName === "PlacedItem" ||
    typeName === "RasterItem" ||
    typeName === "SymbolItem" ||
    typeName === "MeshItem" ||
    typeName === "PluginItem"
  );
}

function doodItemUuid(item) {
  try {
    if (item.uuid !== undefined && item.uuid !== null && String(item.uuid).length > 0) return String(item.uuid);
  } catch (e) {}
  return null;
}

/** note "ooo:id:<key>;uuid:<uuid>" -> { key, uuid } | null */
function doodParseNote(item) {
  try {
    var note = String(item.note || "");
    if (note.indexOf(DOOD_NOTE_PREFIX) !== 0) return null;
    var rest = note.slice(DOOD_NOTE_PREFIX.length);
    var semi = rest.indexOf(";uuid:");
    if (semi < 0) return { key: rest, uuid: null };
    return { key: rest.slice(0, semi), uuid: rest.slice(semi + 6) };
  } catch (e) {
    return null;
  }
}

function doodIsPreviewItem(item) {
  try {
    return String(item.note || "") === DOOD_PREVIEW_NOTE;
  } catch (e) {
    return false;
  }
}

function doodWriteNote(item, key, uuid) {
  try {
    item.note = DOOD_NOTE_PREFIX + key + (uuid ? ";uuid:" + uuid : "");
  } catch (e) {}
}

function doodMintSynKey(item, indexHint) {
  return "syn:" + item.typename + ":" + String(indexHint) + "_" + String(Math.round(Math.random() * 1e9));
}

/**
 * Stable identity for one item.
 *  - Illustrator uuid when present (unique, survives save).
 *  - An identity note wins over the uuid only when the note names THIS uuid
 *    (recreated-on-Land items keep their node id that way).
 *  - A note naming another uuid means "I am a copy": drop it, use own uuid.
 */
function doodItemKey(item, seen, indexHint) {
  var uuid = doodItemUuid(item);
  var note = doodParseNote(item);
  var key = null;
  if (note && note.key) {
    if (!note.uuid) {
      key = note.key;
      if (uuid) doodWriteNote(item, key, uuid);
    } else if (uuid && note.uuid === uuid) {
      key = note.key;
    } else if (!uuid) {
      key = note.key;
    } else {
      key = uuid;
      try {
        item.note = "";
      } catch (e) {}
    }
  }
  if (!key) {
    key = uuid;
    if (!key) {
      key = doodMintSynKey(item, indexHint);
      doodWriteNote(item, key, null);
    }
  }
  if (seen && seen[key]) {
    var fresh = uuid && uuid !== key ? uuid : doodMintSynKey(item, indexHint);
    doodWriteNote(item, fresh, uuid);
    key = fresh;
  }
  return key;
}

/* ---------- Signatures ---------- */

function doodBounds(item) {
  try {
    var b = item.geometricBounds;
    if (!b || b.length < 4) return null;
    return { left: b[0], top: b[1], right: b[2], bottom: b[3] };
  } catch (e) {
    return null;
  }
}

function doodBoundsCenter(item) {
  var b = doodBounds(item);
  if (!b) return null;
  return [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
}

function doodBoundsSize(item) {
  var b = doodBounds(item);
  if (!b) return [0, 0];
  return [Math.abs(b.right - b.left), Math.abs(b.top - b.bottom)];
}

function doodReadMatrix(item) {
  try {
    var m = item.matrix;
    if (m) return [Number(m.mValueA), Number(m.mValueB), Number(m.mValueC), Number(m.mValueD), Number(m.mValueTX), Number(m.mValueTY)];
  } catch (e) {}
  var c = doodBoundsCenter(item);
  return c ? [1, 0, 0, 1, c[0], c[1]] : null;
}

function doodPathPointsOf(item) {
  if (item.typename === "PathItem") return [item];
  if (item.typename === "CompoundPathItem") {
    var out = [];
    try {
      for (var i = 0; i < item.pathItems.length; i++) out.push(item.pathItems[i]);
    } catch (e) {}
    return out;
  }
  return [];
}

function doodPathShapeKind(item) {
  if (item.typename !== "PathItem") return null;
  try {
    var count = item.pathPoints.length;
    if (!item.closed && count === 2) return "line";
    if (item.closed && count === 4) return "rectangle";
    if (item.closed && count >= 8) return "ellipse";
    if (!item.closed && count >= 3) return "path";
    if (item.closed) return "shape";
  } catch (e) {}
  return "path";
}

function doodDefaultLabel(item) {
  var type = item.typename;
  if (type === "PathItem") {
    var shape = doodPathShapeKind(item);
    if (shape === "rectangle") return "Rectangle";
    if (shape === "ellipse") return "Ellipse";
    if (shape === "line") return "Line";
    return "Path";
  }
  if (type === "CompoundPathItem") return "Compound path";
  if (type === "TextFrame") {
    try {
      var t = String(item.contents || "").replace(/\s+/g, " ");
      if (t.length > 0) return "Text \u201c" + (t.length > 18 ? t.slice(0, 18) + "\u2026" : t) + "\u201d";
    } catch (e) {}
    return "Text";
  }
  if (type === "PlacedItem") return "Placed file";
  if (type === "RasterItem") return "Image";
  if (type === "SymbolItem") return "Symbol";
  if (type === "MeshItem") return "Mesh";
  if (type === "PluginItem") return "Live art";
  return type || "Object";
}

function doodItemLabel(item) {
  try {
    if (item.name && String(item.name).length > 0) return String(item.name);
  } catch (e) {}
  return doodDefaultLabel(item);
}

/** Must be a Core GeometricClass value: curve | profile | annotation | instance. */
function doodGeometricClass(item) {
  var t = item.typename;
  if (t === "CompoundPathItem") return "profile";
  if (t === "TextFrame") return "annotation";
  if (t === "PlacedItem" || t === "RasterItem" || t === "SymbolItem" || t === "PluginItem" || t === "MeshItem") return "instance";
  return "curve";
}

function doodColorSig(c) {
  try {
    if (!c) return "none";
    var t = c.typename;
    if (t === "RGBColor") return "rgb(" + Math.round(c.red) + "," + Math.round(c.green) + "," + Math.round(c.blue) + ")";
    if (t === "CMYKColor") return "cmyk(" + Math.round(c.cyan) + "," + Math.round(c.magenta) + "," + Math.round(c.yellow) + "," + Math.round(c.black) + ")";
    if (t === "GrayColor") return "gray(" + Math.round(c.gray) + ")";
    if (t === "SpotColor") return "spot(" + (c.spot ? c.spot.name : "?") + "," + Math.round(c.tint) + ")";
    if (t === "GradientColor") return "grad(" + (c.gradient ? c.gradient.name : "?") + ")";
    if (t === "PatternColor") return "pat(" + (c.pattern ? c.pattern.name : "?") + ")";
    if (t === "NoColor") return "none";
    return t || "color";
  } catch (e) {
    return "color";
  }
}

function doodColorSnapshot(c) {
  try {
    if (!c) return null;
    var t = c.typename;
    if (t === "RGBColor") return { t: "rgb", v: [c.red, c.green, c.blue] };
    if (t === "CMYKColor") return { t: "cmyk", v: [c.cyan, c.magenta, c.yellow, c.black] };
    if (t === "GrayColor") return { t: "gray", v: [c.gray] };
    if (t === "NoColor") return { t: "none" };
    return { t: "other", sig: doodColorSig(c) };
  } catch (e) {
    return null;
  }
}

function doodColorFromSnapshot(s) {
  if (!s) return null;
  var c;
  if (s.t === "rgb") {
    c = new RGBColor();
    c.red = s.v[0];
    c.green = s.v[1];
    c.blue = s.v[2];
    return c;
  }
  if (s.t === "cmyk") {
    c = new CMYKColor();
    c.cyan = s.v[0];
    c.magenta = s.v[1];
    c.yellow = s.v[2];
    c.black = s.v[3];
    return c;
  }
  if (s.t === "gray") {
    c = new GrayColor();
    c.gray = s.v[0];
    return c;
  }
  if (s.t === "none") return new NoColor();
  return null;
}

/** ExtendScript mis-evaluates nested ternaries (a ? b : c ? d : e), so branch explicitly. */
function doodStylePathOf(item, type) {
  if (type === "PathItem") return item;
  try {
    if (item.pathItems && item.pathItems.length) return item.pathItems[0];
  } catch (e) {}
  return null;
}

function doodStyleSig(item) {  var type = item.typename;
  var parts = [];
  try {
    if (type === "PathItem" || type === "CompoundPathItem") {
      var p = doodStylePathOf(item, type);
      if (p) {
        parts.push(p.filled ? doodColorSig(p.fillColor) : "nofill");
        parts.push(p.stroked ? doodColorSig(p.strokeColor) + "/" + doodRound(p.strokeWidth, 2) : "nostroke");
      }
    } else if (type === "TextFrame") {
      try {
        var ch = item.textRange.characterAttributes;
        parts.push(doodColorSig(ch.fillColor));
        parts.push(String(doodRound(ch.size, 1)));
        parts.push(String(ch.textFont ? ch.textFont.name : ""));
      } catch (e1) {}
    }
    parts.push("op" + doodRound(item.opacity, 1));
  } catch (e) {}
  return parts.join("|");
}

function doodStyleSnapshot(item) {
  var out = { op: null };
  try {
    out.op = item.opacity;
    var type = item.typename;
    if (type === "PathItem" || type === "CompoundPathItem") {
      var p = doodStylePathOf(item, type);
      if (p) {
        out.filled = Boolean(p.filled);
        out.stroked = Boolean(p.stroked);
        out.fill = p.filled ? doodColorSnapshot(p.fillColor) : null;
        out.stroke = p.stroked ? doodColorSnapshot(p.strokeColor) : null;
        out.sw = p.stroked ? p.strokeWidth : null;
      }
    }
  } catch (e) {}
  return out;
}

function doodApplyStyle(item, style) {
  if (!item || !style) return false;
  var did = false;
  try {
    var paths = doodPathPointsOf(item);
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (style.filled === false) {
        p.filled = false;
        did = true;
      } else if (style.fill) {
        var fc = doodColorFromSnapshot(style.fill);
        if (fc) {
          p.filled = true;
          p.fillColor = fc;
          did = true;
        }
      }
      if (style.stroked === false) {
        p.stroked = false;
        did = true;
      } else if (style.stroke) {
        var sc = doodColorFromSnapshot(style.stroke);
        if (sc) {
          p.stroked = true;
          p.strokeColor = sc;
          if (typeof style.sw === "number") p.strokeWidth = style.sw;
          did = true;
        }
      }
    }
    if (typeof style.op === "number" && Math.abs(item.opacity - style.op) > 0.01) {
      item.opacity = style.op;
      did = true;
    }
  } catch (e) {}
  return did;
}

function doodTextSig(item) {
  if (item.typename !== "TextFrame") return "";
  try {
    return String(item.contents || "").slice(0, 400);
  } catch (e) {
    return "";
  }
}

/** Shape fingerprints: form (scale-invariant, rotation-variant) + radial (both invariant). */
function doodShapeSigs(item) {
  var paths = doodPathPointsOf(item);
  if (!paths.length) return { count: 0, form: item.typename, radial: item.typename };
  var pts = [];
  var i, j;
  for (i = 0; i < paths.length; i++) {
    try {
      var pp = paths[i].pathPoints;
      for (j = 0; j < pp.length; j++) pts.push([pp[j].anchor[0], pp[j].anchor[1]]);
    } catch (e) {}
  }
  if (!pts.length) return { count: 0, form: item.typename, radial: item.typename };
  var cx = 0;
  var cy = 0;
  for (i = 0; i < pts.length; i++) {
    cx += pts[i][0];
    cy += pts[i][1];
  }
  cx /= pts.length;
  cy /= pts.length;
  var maxD = 1e-9;
  var dists = [];
  for (i = 0; i < pts.length; i++) {
    var dx = pts[i][0] - cx;
    var dy = pts[i][1] - cy;
    var d = Math.sqrt(dx * dx + dy * dy);
    dists.push(d);
    if (d > maxD) maxD = d;
  }
  var form = [];
  for (i = 0; i < pts.length; i++) {
    form.push(doodRound((pts[i][0] - cx) / maxD, 3), doodRound((pts[i][1] - cy) / maxD, 3));
  }
  var radial = [];
  for (i = 0; i < dists.length; i++) radial.push(doodRound(dists[i] / maxD, 3));
  radial.sort(function (a, b) {
    return a - b;
  });
  var closedFlag = "";
  try {
    closedFlag = paths.length === 1 ? String(paths[0].closed) : String(paths.length);
  } catch (e2) {}
  return { count: pts.length, form: closedFlag + "|" + form.join(","), radial: closedFlag + "|" + radial.join(",") };
}

/* ---------- Scan (never mutates geometry) ---------- */

function doodLayerName(item) {
  try {
    return item.layer ? String(item.layer.name) : "";
  } catch (e) {
    return "";
  }
}

function doodIsInternalLayer(layer) {
  try {
    var n = String(layer.name);
    return n === DOOD_PREVIEW_LAYER || n === DOOD_DOC_LAYER_NAME;
  } catch (e) {
    return false;
  }
}

function doodPushTrackable(item, out, seen, indexHint, withGeometry) {
  if (!item) return;
  var type = item.typename;
  if (!doodIsTrackableType(type)) return;
  if (doodIsPreviewItem(item)) return;
  var key = doodItemKey(item, seen, indexHint);
  var matrix = doodReadMatrix(item);
  if (!matrix) return;
  seen[key] = true;
  var sigs = doodShapeSigs(item);
  var row = {
    key: key,
    uuid: doodItemUuid(item),
    label: doodItemLabel(item),
    kind: type,
    geometricClass: doodGeometricClass(item),
    shape: doodPathShapeKind(item),
    matrix: matrix,
    center: doodBoundsCenter(item),
    size: doodBoundsSize(item),
    pointCount: sigs.count,
    formSig: sigs.form,
    radialSig: sigs.radial,
    styleSig: doodStyleSig(item),
    textSig: doodTextSig(item),
    layer: doodLayerName(item),
  };
  if (withGeometry) {
    row.geometry = doodExportGeometry(item);
    row.style = doodStyleSnapshot(item);
    // Layers-panel name travels with the shape so a deleted item Lands back named.
    try {
      row.name = item.name && String(item.name).length > 0 ? String(item.name) : null;
    } catch (eName) {
      row.name = null;
    }
  }
  out.push(row);
}

function doodWalkItems(container, out, seen, withGeometry) {
  var items;
  try {
    items = container.pageItems;
  } catch (e) {
    return;
  }
  if (!items) return;
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var type;
    try {
      type = item.typename;
    } catch (e2) {
      continue;
    }
    if (type === "GroupItem") {
      doodWalkItems(item, out, seen, withGeometry);
    } else {
      doodPushTrackable(item, out, seen, out.length, withGeometry);
    }
  }
}

function doodWalkLayers(layers, out, seen, withGeometry) {
  for (var li = 0; li < layers.length; li++) {
    var layer = layers[li];
    if (doodIsInternalLayer(layer)) continue;
    doodWalkItems(layer, out, seen, withGeometry);
    try {
      if (layer.layers && layer.layers.length) doodWalkLayers(layer.layers, out, seen, withGeometry);
    } catch (e) {}
  }
}

function doodScanRows(doc, withGeometry) {
  var out = [];
  var seen = {};
  doodWalkLayers(doc.layers, out, seen, withGeometry);
  return out;
}

function doodScan() {
  try {
    if (app.documents.length === 0) return doodJson([]);
    var started = new Date().getTime();
    var rows = doodScanRows(app.activeDocument, false);
    return doodJson({ rows: rows, ms: new Date().getTime() - started, stage: doodStageState(app.activeDocument) });
  } catch (e) {
    return doodErr(e);
  }
}

function doodExportGeometry(item) {
  var paths = doodPathPointsOf(item);
  if (!paths.length) return null;
  var out = [];
  for (var i = 0; i < paths.length; i++) {
    try {
      var pp = paths[i].pathPoints;
      var points = [];
      for (var j = 0; j < pp.length; j++) {
        points.push({
          a: [pp[j].anchor[0], pp[j].anchor[1]],
          l: [pp[j].leftDirection[0], pp[j].leftDirection[1]],
          r: [pp[j].rightDirection[0], pp[j].rightDirection[1]],
          t: String(pp[j].pointType) === "PointType.SMOOTH" ? "S" : "C",
        });
      }
      out.push({ closed: Boolean(paths[i].closed), points: points });
    } catch (e) {}
  }
  return out.length ? out : null;
}

function doodExportCanvasGeometries() {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    return doodJson(doodScanRows(app.activeDocument, true));
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Find ---------- */

function doodFindItemByKey(doc, key) {
  if (!key) return null;
  try {
    if (String(key).indexOf("syn:") !== 0 && doc.getPageItemFromUuid) {
      var byApi = doc.getPageItemFromUuid(key);
      if (byApi && !doodIsPreviewItem(byApi)) {
        var noteA = doodParseNote(byApi);
        if (!noteA || !noteA.key || noteA.key === key) return byApi;
      }
    }
  } catch (e) {}
  var rows = [];
  var seen = {};
  doodWalkLayersFind(doc.layers, key, rows);
  return rows.length ? rows[0] : null;
}

function doodWalkLayersFind(layers, key, found) {
  for (var li = 0; li < layers.length && !found.length; li++) {
    var layer = layers[li];
    if (doodIsInternalLayer(layer)) continue;
    doodWalkItemsFind(layer, key, found);
    try {
      if (!found.length && layer.layers && layer.layers.length) doodWalkLayersFind(layer.layers, key, found);
    } catch (e) {}
  }
}

function doodWalkItemsFind(container, key, found) {
  var items;
  try {
    items = container.pageItems;
  } catch (e) {
    return;
  }
  for (var i = 0; i < items.length && !found.length; i++) {
    var item = items[i];
    var type;
    try {
      type = item.typename;
    } catch (e2) {
      continue;
    }
    if (type === "GroupItem") {
      doodWalkItemsFind(item, key, found);
      continue;
    }
    if (!doodIsTrackableType(type) || doodIsPreviewItem(item)) continue;
    var note = doodParseNote(item);
    var uuid = doodItemUuid(item);
    if (note && note.key === key && (!note.uuid || !uuid || note.uuid === uuid)) {
      found.push(item);
      return;
    }
    if (!note && uuid === key) {
      found.push(item);
      return;
    }
  }
}

/* ---------- Geometry / pose application ---------- */

function doodApplyCenterPose(item, targetCenter) {
  if (!item || !targetCenter || targetCenter.length < 2) return false;
  var current = doodBoundsCenter(item);
  if (!current) return false;
  var dx = Number(targetCenter[0]) - current[0];
  var dy = Number(targetCenter[1]) - current[1];
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return true;
  item.translate(dx, dy);
  return true;
}

function doodApplyPathGeometry(path, geom) {
  if (!path || !geom || !geom.points) return false;
  try {
    var target = geom.points;
    var anchors = [];
    var i;
    for (i = 0; i < target.length; i++) anchors.push([target[i].a[0], target[i].a[1]]);
    if (anchors.length >= 2) {
      path.setEntirePath(anchors);
    } else {
      while (path.pathPoints.length > target.length) path.pathPoints[path.pathPoints.length - 1].remove();
      for (i = path.pathPoints.length; i < target.length; i++) path.pathPoints.add();
    }
    for (i = 0; i < target.length && i < path.pathPoints.length; i++) {
      var pt = path.pathPoints[i];
      pt.anchor = [target[i].a[0], target[i].a[1]];
      pt.leftDirection = [target[i].l[0], target[i].l[1]];
      pt.rightDirection = [target[i].r[0], target[i].r[1]];
      pt.pointType = target[i].t === "S" ? PointType.SMOOTH : PointType.CORNER;
    }
    path.closed = Boolean(geom.closed);
    return true;
  } catch (e) {
    return false;
  }
}

function doodApplyGeometry(item, geometry) {
  if (!item || !geometry || !(geometry instanceof Array)) return false;
  var paths = doodPathPointsOf(item);
  if (!paths.length || paths.length !== geometry.length) return false;
  var ok = true;
  for (var i = 0; i < paths.length; i++) ok = doodApplyPathGeometry(paths[i], geometry[i]) && ok;
  return ok;
}

/** Recreate a PathItem / CompoundPathItem from a geometry snapshot. */
function doodRecreate(container, row) {
  if (!row || !row.geometry || !(row.geometry instanceof Array) || !row.geometry.length) return null;
  try {
    var item;
    if (row.geometry.length === 1) {
      item = container.pathItems.add();
      doodApplyPathGeometry(item, row.geometry[0]);
    } else {
      item = container.compoundPathItems.add();
      for (var i = 0; i < row.geometry.length; i++) {
        var sub = item.pathItems.add();
        doodApplyPathGeometry(sub, row.geometry[i]);
      }
    }
    if (row.style) doodApplyStyle(item, row.style);
    // row.name is the Layers-panel name captured with the shape; row.label falls
    // back to the entity key when the item is gone, which must never become a name.
    if (row.name) {
      try {
        item.name = row.name;
      } catch (e2) {}
    }
    return item;
  } catch (e) {
    return null;
  }
}

/* ---------- Echo stage (preview overlay) ---------- */

function doodFindPreviewLayer(doc) {
  for (var i = 0; i < doc.layers.length; i++) {
    if (String(doc.layers[i].name) === DOOD_PREVIEW_LAYER) return doc.layers[i];
  }
  return null;
}

function doodEnsurePreviewLayer(doc) {
  var layer = doodFindPreviewLayer(doc);
  if (layer) {
    layer.locked = false;
    layer.visible = true;
    return layer;
  }
  layer = doc.layers.add();
  layer.name = DOOD_PREVIEW_LAYER;
  try {
    layer.printable = false;
  } catch (e) {}
  return layer;
}

function doodRemovePreviewLayer(doc) {
  var layer = doodFindPreviewLayer(doc);
  if (!layer) return 0;
  var count = 0;
  try {
    layer.locked = false;
    count = layer.pageItems.length;
    layer.remove();
  } catch (e) {
    try {
      while (layer.pageItems.length) {
        layer.pageItems[0].remove();
        count++;
      }
      layer.remove();
    } catch (e2) {}
  }
  return count;
}

function doodStageState(doc) {
  var layer = doodFindPreviewLayer(doc);
  if (!layer) return { up: false, previewCount: 0 };
  var n = 0;
  try {
    n = layer.pageItems.length;
  } catch (e) {}
  return { up: true, previewCount: n };
}

function doodStageIntact() {
  try {
    if (app.documents.length === 0) return doodJson({ up: false, previewCount: 0 });
    return doodJson(doodStageState(app.activeDocument));
  } catch (e) {
    return doodErr(e);
  }
}

/**
 * Show a past moment without touching Working geometry.
 * payload: { assignments: [{ key, center, geometry, style, label }], hiddenKeys: [prior] }
 * Working items are parked with hidden=true (recorded in hiddenKeys); tagged
 * duplicates on __DOOD_PREVIEW__ carry the past pose/shape/style.
 */
function doodStageShow(payloadJson) {
  try {
    var payload = doodParse(payloadJson);
    if (!payload || !(payload.assignments instanceof Array)) return doodJson({ error: "bad_payload" });
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var priorHidden = payload.hiddenKeys instanceof Array ? payload.hiddenKeys : [];
    var i;

    // Rebuild from a clean stage so a second preview never stacks duplicates.
    doodRemovePreviewLayer(doc);
    var hiddenKeys = [];
    var priorMap = {};
    for (i = 0; i < priorHidden.length; i++) priorMap[priorHidden[i]] = true;

    var working = doodScanRows(doc, false);
    var byKey = {};
    for (i = 0; i < working.length; i++) byKey[working[i].key] = working[i];

    var layer = doodEnsurePreviewLayer(doc);
    var previewCount = 0;
    var recreated = 0;
    var missing = 0;
    var keep = {};

    for (i = 0; i < payload.assignments.length; i++) {
      var row = payload.assignments[i];
      keep[row.key] = true;
      var item = doodFindItemByKey(doc, row.key);
      var dup = null;
      if (item) {
        try {
          dup = item.duplicate(layer, ElementPlacement.PLACEATBEGINNING);
        } catch (eDup) {
          dup = null;
        }
      }
      if (!dup) {
        dup = doodRecreate(layer, row);
        if (dup) recreated++;
      }
      if (!dup) {
        missing++;
        continue;
      }
      try {
        dup.note = DOOD_PREVIEW_NOTE;
        dup.hidden = false;
        dup.locked = false;
        if (row.geometry && !doodApplyGeometry(dup, row.geometry)) {
          if (row.center) doodApplyCenterPose(dup, row.center);
        } else if (!row.geometry && row.center) {
          doodApplyCenterPose(dup, row.center);
        }
        if (row.style) doodApplyStyle(dup, row.style);
        previewCount++;
      } catch (ePose) {}
    }

    // Park every Working item (the moment is the whole canvas, not a subset).
    for (i = 0; i < working.length; i++) {
      var w = doodFindItemByKey(doc, working[i].key);
      if (!w) continue;
      try {
        if (!w.hidden || priorMap[working[i].key]) {
          w.hidden = true;
          hiddenKeys.push(working[i].key);
        }
      } catch (eHide) {}
    }

    try {
      layer.locked = true;
    } catch (eLock) {}
    try {
      app.redraw();
    } catch (eRedraw) {}

    return doodJson({ ok: true, previewCount: previewCount, recreated: recreated, missing: missing, hiddenKeys: hiddenKeys });
  } catch (e) {
    return doodErr(e);
  }
}

/** Tear the stage down: delete preview duplicates, restore Working visibility. */
function doodStageClear(payloadJson) {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var payload = doodParse(payloadJson || "{}") || {};
    var hiddenKeys = payload.hiddenKeys instanceof Array ? payload.hiddenKeys : [];
    var removed = doodRemovePreviewLayer(doc);
    var restored = 0;
    var i;
    if (hiddenKeys.length) {
      for (i = 0; i < hiddenKeys.length; i++) {
        var item = doodFindItemByKey(doc, hiddenKeys[i]);
        if (!item) continue;
        try {
          item.hidden = false;
          restored++;
        } catch (e) {}
      }
    } else if (payload.all) {
      var rows = doodScanRows(doc, false);
      for (i = 0; i < rows.length; i++) {
        var w = doodFindItemByKey(doc, rows[i].key);
        if (!w) continue;
        try {
          if (w.hidden) {
            w.hidden = false;
            restored++;
          }
        } catch (e2) {}
      }
    }
    try {
      app.redraw();
    } catch (eRedraw) {}
    return doodJson({ ok: true, removed: removed, restored: restored });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Land (the only Working write) ---------- */

/**
 * payload: { assignments: [{ key, center, geometry, style, label, kind }],
 *            protectKeys: [keys created while previewing; never removed],
 *            hiddenKeys: [stage hidden keys to restore first] }
 */
function doodLandApply(payloadJson) {
  try {
    var payload = doodParse(payloadJson);
    if (!payload || !(payload.assignments instanceof Array)) return doodJson({ error: "bad_payload" });
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var i;

    doodRemovePreviewLayer(doc);
    var hiddenKeys = payload.hiddenKeys instanceof Array ? payload.hiddenKeys : [];
    for (i = 0; i < hiddenKeys.length; i++) {
      var h = doodFindItemByKey(doc, hiddenKeys[i]);
      if (h) {
        try {
          h.hidden = false;
        } catch (eH) {}
      }
    }

    var protect = {};
    var protectKeys = payload.protectKeys instanceof Array ? payload.protectKeys : [];
    for (i = 0; i < protectKeys.length; i++) protect[protectKeys[i]] = true;

    var keep = {};
    var applied = 0;
    var recreatedRows = [];
    var missing = 0;
    var skipped = 0;
    var geometries = 0;
    var targetLayer = null;
    try {
      targetLayer = doc.activeLayer;
      if (doodIsInternalLayer(targetLayer) || targetLayer.locked || !targetLayer.visible) targetLayer = null;
    } catch (eL) {
      targetLayer = null;
    }
    if (!targetLayer) {
      for (i = 0; i < doc.layers.length; i++) {
        if (!doodIsInternalLayer(doc.layers[i]) && !doc.layers[i].locked && doc.layers[i].visible) {
          targetLayer = doc.layers[i];
          break;
        }
      }
    }

    for (i = 0; i < payload.assignments.length; i++) {
      var row = payload.assignments[i];
      keep[row.key] = true;
      var item = doodFindItemByKey(doc, row.key);
      if (!item) {
        var made = targetLayer ? doodRecreate(targetLayer, row) : null;
        if (!made) {
          missing++;
          continue;
        }
        var newUuid = doodItemUuid(made);
        doodWriteNote(made, row.key, newUuid);
        recreatedRows.push({ key: row.key, uuid: newUuid });
        applied++;
        geometries++;
        continue;
      }
      try {
        item.hidden = false;
        var did = false;
        if (row.geometry && doodApplyGeometry(item, row.geometry)) {
          geometries++;
          did = true;
        } else if (row.center) {
          did = doodApplyCenterPose(item, row.center);
        }
        if (row.style && doodApplyStyle(item, row.style)) did = true;
        if (did) applied++;
        else skipped++;
      } catch (ePose) {
        skipped++;
      }
    }

    var removed = 0;
    var current = doodScanRows(doc, false);
    for (i = 0; i < current.length; i++) {
      var key = current[i].key;
      if (keep[key] || protect[key]) continue;
      var doomed = doodFindItemByKey(doc, key);
      if (!doomed) continue;
      try {
        doomed.remove();
        removed++;
      } catch (eRm) {}
    }
    try {
      app.redraw();
    } catch (eRedraw) {}
    return doodJson({
      ok: true,
      applied: applied,
      removed: removed,
      missing: missing,
      skipped: skipped,
      geometries: geometries,
      recreated: recreatedRows,
    });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Selection ---------- */

function doodGetSelectionKeys() {
  try {
    if (app.documents.length === 0) return doodJson([]);
    var sel = app.activeDocument.selection;
    var out = [];
    if (!sel || !sel.length) return doodJson(out);
    for (var i = 0; i < sel.length; i++) {
      var item = sel[i];
      if (!doodIsTrackableType(item.typename) || doodIsPreviewItem(item)) continue;
      var note = doodParseNote(item);
      var uuid = doodItemUuid(item);
      out.push(note && note.key && (!note.uuid || note.uuid === uuid) ? note.key : uuid);
    }
    return doodJson(out);
  } catch (e) {
    return doodErr(e);
  }
}

function doodSelectKeys(payloadJson) {
  try {
    if (app.documents.length === 0) return doodJson({ error: "no_doc" });
    var keys = doodParse(payloadJson);
    if (!(keys instanceof Array)) return doodJson({ error: "bad_payload" });
    var doc = app.activeDocument;
    var picked = [];
    for (var i = 0; i < keys.length; i++) {
      var item = doodFindItemByKey(doc, keys[i]);
      if (item) picked.push(item);
    }
    doc.selection = picked;
    return doodJson({ ok: true, selected: picked.length });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- What is on the artboard (no path points, no file edits) ---------- */

function doodGeometryNote() {
  try {
    if (!app.documents.length) return doodJson({ note: "No document is open." });
    var doc = app.activeDocument;
    var paths = 0;
    var text = 0;
    var other = 0;
    var closed = 0;
    var openPaths = 0;
    var items = doc.pageItems;
    var seen = 0;
    var limit = Math.min(items.length, 400);
    for (var i = 0; i < limit; i++) {
      var item = items[i];
      if (doodIsPreviewItem(item)) continue;
      seen++;
      var type = item.typename;
      if (type === "PathItem") {
        paths++;
        try {
          if (item.closed) closed++;
          else openPaths++;
        } catch (eClosed) {}
      } else if (type === "CompoundPathItem") {
        paths++;
      } else if (type === "TextFrame") {
        text++;
      } else {
        other++;
      }
    }
    var sel = doc.selection;
    var selN = sel && sel.length ? sel.length : 0;
    var selBits = [];
    var selLimit = Math.min(selN, 6);
    for (var s = 0; s < selLimit; s++) {
      try { selBits.push(doodDefaultLabel(sel[s])); } catch (eSel) {}
    }
    var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()];
    var rect = ab.artboardRect;
    var w = Math.round(Math.abs(rect[2] - rect[0]));
    var h = Math.round(Math.abs(rect[1] - rect[3]));
    var bits = [];
    if (paths) bits.push(paths + (paths === 1 ? " path" : " paths"));
    if (text) bits.push(text + (text === 1 ? " text frame" : " text frames"));
    if (other) bits.push(other + (other === 1 ? " other object" : " other objects"));
    var note = bits.length ? "On the artboard: " + bits.join(", ") + "." : "The artboard is empty.";
    if (closed || openPaths) note += " " + closed + " closed, " + openPaths + " open.";
    if (selN) {
      note += " Selected: " + selN;
      if (selBits.length) note += " (" + selBits.join(", ") + (selN > selBits.length ? ", more" : "") + ")";
      note += ".";
    }
    note += " Artboard " + ab.name + " is about " + w + " by " + h + ".";
    if (items.length > limit) note += " Count stopped at " + limit + ".";
    if (note.length > 480) note = note.substring(0, 480);
    return doodJson({ note: note });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Chronicle still ---------- */

function doodCaptureChroniclePng() {
  try {
    if (!app.documents.length) return doodJson({ error: "No document" });
    var doc = app.activeDocument;
    var bounds = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
    var width = Math.abs(bounds[2] - bounds[0]);
    var height = Math.abs(bounds[1] - bounds[3]);
    var file = new File(Folder.temp.fsName + "/dood-chronicle-" + new Date().getTime() + ".png");
    var options = new ExportOptionsPNG24();
    options.artBoardClipping = true;
    options.transparency = false;
    options.antiAliasing = true;
    options.horizontalScale = options.verticalScale = Math.min(100, (1280 / Math.max(width, height, 1)) * 100);
    doc.exportFile(file, ExportType.PNG24, options);
    return doodJson({ path: file.fsName });
  } catch (e) {
    return doodErr(e);
  }
}

/* ---------- Host self test (no document mutation) ---------- */

function doodHostSelfTest() {
  var errors = [];
  try {
    var parsed = doodParse(doodJson({ a: [1, "x\"y", null], b: true }));
    if (!parsed || parsed.a[1] !== 'x"y' || parsed.b !== true) errors.push("json roundtrip");
    var fake = { note: DOOD_NOTE_PREFIX + "k1;uuid:u1" };
    var n = doodParseNote(fake);
    if (!n || n.key !== "k1" || n.uuid !== "u1") errors.push("note parse");
    if (doodParseNote({ note: "hello" }) !== null) errors.push("non-note ignored");
    if (doodParseNote({ note: DOOD_NOTE_PREFIX + "legacy" }).uuid !== null) errors.push("legacy note has no uuid");
    var geo = doodParse(doodGeometryNote());
    if (!geo || !geo.note) errors.push("geometry note");
    else if (!app.documents.length && geo.note.indexOf("No document") === -1) errors.push("geometry empty");
  } catch (e) {
    errors.push(String(e));
  }
  return doodJson({ ok: errors.length === 0, errors: errors });
}

/* ---------- Legacy aliases (older panel builds) ---------- */

function echoReadEsiConfig() {
  return doodReadEsiConfig();
}
function echoGetDocInfo() {
  return doodGetDocInfo();
}
function echoBindDocInstance() {
  return doodBindDocInstance();
}
function echoReadAnchor(p) {
  return doodReadAnchor(p);
}
function echoWriteAnchor(p, j) {
  return doodWriteAnchor(p, j);
}
function echoDeleteAnchor(p) {
  return doodDeleteAnchor(p);
}
function echoUnhideAll() {
  return doodStageClear('{"all":true}');
}
function echoCaptureChroniclePng() {
  return doodCaptureChroniclePng();
}
