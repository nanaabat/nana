#target illustrator



function echoJson(obj) {

  function esc(s) {

    return String(s)

      .replace(/\\/g, "\\\\")

      .replace(/"/g, '\\"')

      .replace(/\r/g, "\\r")

      .replace(/\n/g, "\\n");

  }

  if (obj === null || obj === undefined) return "null";

  if (typeof obj === "boolean" || typeof obj === "number") return String(obj);

  if (typeof obj === "string") return '"' + esc(obj) + '"';

  if (obj instanceof Array) {

    var items = [];

    for (var i = 0; i < obj.length; i++) items.push(echoJson(obj[i]));

    return "[" + items.join(",") + "]";

  }

  var parts = [];

  for (var k in obj) {

    if (!obj.hasOwnProperty(k)) continue;

    parts.push('"' + esc(k) + '":' + echoJson(obj[k]));

  }

  return "{" + parts.join(",") + "}";

}



function echoHomeDir() {

  return Folder("~").fsName;

}



function echoEsiConfigPaths() {

  var home = Folder("~").fsName;

  return [home + "/.esi/config.json", home + "\\.esi\\config.json"];

}



function echoReadEsiConfig() {

  try {

    var paths = echoEsiConfigPaths();

    for (var i = 0; i < paths.length; i++) {

      var f = new File(paths[i]);

      if (!f.exists) continue;

      f.open("r");

      f.encoding = "UTF-8";

      var txt = f.read();

      f.close();

      if (txt && txt.length > 0) return txt;

    }

    return echoJson({ error: "no_config" });

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoGetDocInfo() {

  try {

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    var doc = app.activeDocument;

    var info = { name: doc.name, saved: doc.saved };

    try {

      if (doc.fullName) info.path = doc.fullName.fsName;

    } catch (e2) {}

    info.key = info.path || ("unsaved:" + doc.name);

    return echoJson(info);

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoAnchorPath(docPath) {

  var file = new File(docPath);

  var dir = file.parent;

  return dir.fsName + "/.ooo/" + file.name + ".json";

}



function echoReadAnchor(docPath) {

  try {

    var p = echoAnchorPath(docPath);

    var f = new File(p);

    if (!f.exists) return "";

    f.open("r");

    f.encoding = "UTF-8";

    var txt = f.read();

    f.close();

    return txt;

  } catch (e) {

    return "";

  }

}



function echoWriteAnchor(docPath, jsonStr) {

  try {

    var file = new File(docPath);

    var dir = file.parent;

    var oooDir = new Folder(dir.fsName + "/.ooo");

    if (!oooDir.exists) oooDir.create();

    var anchorFile = new File(oooDir.fsName + "/" + file.name + ".json");

    anchorFile.open("w");

    anchorFile.encoding = "UTF-8";

    anchorFile.write(jsonStr);

    anchorFile.close();

    return echoJson({ ok: true });

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoIsTrackableType(typeName) {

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



function echoItemUuid(item) {

  try {

    if (item.uuid !== undefined && item.uuid !== null && String(item.uuid).length > 0) {

      return String(item.uuid);

    }

  } catch (e) {}

  try {

    if (item.id !== undefined && item.id !== null && String(item.id).length > 0) {

      return "id:" + String(item.id);

    }

  } catch (e) {}

  return null;

}



function echoReadMatrix(item) {

  try {

    var m = item.matrix;

    if (!m) return null;

    return [m.mValueA, m.mValueB, m.mValueC, m.mValueD, m.mValueTX, m.mValueTY];

  } catch (e) {

    return null;

  }

}



function echoPathShapeKind(item) {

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



function echoDefaultLabel(item) {

  var type = item.typename;

  if (type === "PathItem") {

    var shape = echoPathShapeKind(item);

    if (shape === "rectangle") return "Rectangle";

    if (shape === "ellipse") return "Ellipse";

    if (shape === "line") return "Line";

    return "Path";

  }

  if (type === "CompoundPathItem") return "Compound path";

  if (type === "TextFrame") return "Text";

  if (type === "PlacedItem") return "Placed file";

  if (type === "RasterItem") return "Image";

  if (type === "SymbolItem") return "Symbol";

  if (type === "MeshItem") return "Mesh";

  if (type === "PluginItem") return "Live art";

  return type || "Object";

}



function echoItemLabel(item) {

  try {

    if (item.name && String(item.name).length > 0) return String(item.name);

  } catch (e) {}

  return echoDefaultLabel(item);

}



function echoGeometricClass(item) {

  if (item.typename === "CompoundPathItem") return "profile";

  if (item.typename === "TextFrame") return "annotation";

  if (item.typename === "PlacedItem" || item.typename === "RasterItem") return "asset";

  return "curve";

}



function echoGeometrySig(item) {

  var type = item.typename;

  if (type === "PathItem" || type === "CompoundPathItem") {

    try {

      var pts = [];

      var pp = item.pathPoints;

      for (var i = 0; i < pp.length; i++) {

        pts.push(

          Math.round(pp[i].anchor[0] * 10) / 10,

          Math.round(pp[i].anchor[1] * 10) / 10

        );

      }

      return type + "|" + String(item.closed) + "|" + pts.join(",");

    } catch (e) {

      return type + "|";

    }

  }

  if (type === "TextFrame") {

    try {

      return "TextFrame|" + String(item.width) + "x" + String(item.height) + "|" + String(item.contents).slice(0, 80);

    } catch (e) {

      return "TextFrame|";

    }

  }

  try {

    return type + "|" + String(item.width) + "x" + String(item.height);

  } catch (e) {

    return type + "|";

  }

}



function echoWalkItem(item, out, seen) {

  if (!item) return;

  var type = item.typename;

  if (echoIsTrackableType(type)) {

    var uuid = echoItemUuid(item);

    var matrix = echoReadMatrix(item);

    if (!uuid || !matrix) return;

    if (seen[uuid]) return;

    seen[uuid] = true;

    out.push({

      uuid: uuid,

      label: echoItemLabel(item),

      kind: type,

      geometricClass: echoGeometricClass(item),

      shape: echoPathShapeKind(item),

      matrix: matrix,

      geometrySig: echoGeometrySig(item),

    });

    return;

  }

  if (type === "GroupItem") {

    for (var i = 0; i < item.pageItems.length; i++) {

      echoWalkItem(item.pageItems[i], out, seen);

    }

  }

}



function echoWalkContainer(container, out, seen) {

  if (!container || !container.pageItems) return;

  for (var i = 0; i < container.pageItems.length; i++) {

    echoWalkItem(container.pageItems[i], out, seen);

  }

}



function echoListPaths() {

  try {

    if (app.documents.length === 0) return echoJson([]);

    var doc = app.activeDocument;

    var out = [];

    var seen = {};

    echoWalkContainer(doc, out, seen);

    for (var li = 0; li < doc.layers.length; li++) {

      echoWalkContainer(doc.layers[li], out, seen);

    }

    return echoJson(out);

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoFindItemByUuid(doc, uuid) {

  try {

    if (doc.getPageItemFromUuid) {

      var found = doc.getPageItemFromUuid(uuid);

      if (found) return found;

    }

  } catch (e) {}

  function walk(item) {

    if (!item) return null;

    if (echoIsTrackableType(item.typename) && echoItemUuid(item) === uuid) return item;

    if (item.typename === "GroupItem") {

      for (var i = 0; i < item.pageItems.length; i++) {

        var nested = walk(item.pageItems[i]);

        if (nested) return nested;

      }

    }

    return null;

  }

  for (var j = 0; j < doc.pageItems.length; j++) {

    var top = walk(doc.pageItems[j]);

    if (top) return top;

  }

  for (var li = 0; li < doc.layers.length; li++) {

    var layer = doc.layers[li];

    for (var k = 0; k < layer.pageItems.length; k++) {

      var layerItem = walk(layer.pageItems[k]);

      if (layerItem) return layerItem;

    }

  }

  return null;

}



function echoApplyMatrices(payloadJson) {

  try {

    var payload = eval("(" + payloadJson + ")");

    if (!payload || !payload.assignments) return echoJson({ error: "bad_payload" });

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    var doc = app.activeDocument;

    var applied = 0;

    var skipped = 0;

    for (var i = 0; i < payload.assignments.length; i++) {

      var row = payload.assignments[i];

      var item = echoFindItemByUuid(doc, row.uuid);

      if (!item) {

        skipped++;

        continue;

      }

      var m = row.matrix;

      var mtx = item.matrix;

      mtx.mValueA = m[0];

      mtx.mValueB = m[1];

      mtx.mValueC = m[2];

      mtx.mValueD = m[3];

      mtx.mValueTX = m[4];

      mtx.mValueTY = m[5];

      item.matrix = mtx;

      applied++;

    }

    return echoJson({ applied: applied, skipped: skipped });

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}

