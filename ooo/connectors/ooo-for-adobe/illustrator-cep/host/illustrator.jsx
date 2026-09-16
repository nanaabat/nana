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



var ECHO_DOC_LAYER_NAME = "__OOO_ECHO_DOC__";

var ECHO_DOC_MARKER = "OOO_DOC:";



function echoMintDocInstanceId() {

  return "doc_" + String(new Date().getTime()) + "_" + String(Math.round(Math.random() * 1e9));

}



function echoReadDocInstanceId(doc) {

  try {

    for (var li = 0; li < doc.layers.length; li++) {

      var layer = doc.layers[li];

      if (layer.name !== ECHO_DOC_LAYER_NAME) continue;

      for (var i = 0; i < layer.textFrames.length; i++) {

        var text = String(layer.textFrames[i].contents || "");

        if (text.indexOf(ECHO_DOC_MARKER) === 0) {

          return text.slice(ECHO_DOC_MARKER.length);

        }

      }

    }

  } catch (e) {}

  return null;

}



function echoEnsureDocLayer(doc) {

  try {

    for (var i = 0; i < doc.layers.length; i++) {

      if (doc.layers[i].name === ECHO_DOC_LAYER_NAME) return doc.layers[i];

    }

  } catch (e) {}

  var layer = doc.layers.add();

  layer.name = ECHO_DOC_LAYER_NAME;

  try {

    layer.visible = false;

    layer.locked = true;

    layer.printable = false;

  } catch (e2) {}

  return layer;

}



function echoBindDocInstance() {

  try {

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    var doc = app.activeDocument;

    var instanceId = echoReadDocInstanceId(doc);

    if (!instanceId) {

      instanceId = echoMintDocInstanceId();

      var layer = echoEnsureDocLayer(doc);

      var tf = layer.textFrames.add();

      tf.contents = ECHO_DOC_MARKER + instanceId;

      try {

        tf.hidden = true;

        tf.opacity = 0;

      } catch (e2) {}

    }

    return echoJson({

      instance_id: instanceId,

      key: "unsaved:" + doc.name + ":" + instanceId,

      name: doc.name,

      saved: doc.saved,

    });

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

    if (info.path) {

      info.key = info.path;

    } else {

      var instanceId = echoReadDocInstanceId(doc);

      if (instanceId) {

        info.instance_id = instanceId;

        info.key = "unsaved:" + doc.name + ":" + instanceId;

      }

    }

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



function echoDeleteAnchor(docPath) {

  try {

    var p = echoAnchorPath(docPath);

    var f = new File(p);

    if (f.exists) f.remove();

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



var ECHO_NOTE_PREFIX = "ooo:id:";



function echoNoteId(item) {

  try {

    var note = String(item.note || "");

    if (note.indexOf(ECHO_NOTE_PREFIX) === 0) {

      return note.slice(ECHO_NOTE_PREFIX.length);

    }

  } catch (e) {}

  return null;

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

  return echoNoteId(item);

}



function echoMintSynId(item, indexHint) {

  return "syn:" + item.typename + ":" + String(indexHint) + "_" + String(Math.round(Math.random() * 1e9));

}



function echoEnsurePersistentId(item, indexHint) {

  var uuid = echoItemUuid(item);

  if (uuid) return uuid;

  uuid = echoMintSynId(item, indexHint);

  try {

    item.note = ECHO_NOTE_PREFIX + uuid;

  } catch (e) {}

  return uuid;

}



function echoMatrixFromBounds(item) {

  try {

    var b = item.geometricBounds;

    if (!b || b.length < 4) return null;

    return [1, 0, 0, 1, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

  } catch (e) {

    return null;

  }

}



function echoReadMatrix(item) {

  try {

    var m = item.matrix;

    if (m) {

      if (typeof m.length === "number" && m.length >= 6) {

        return [

          Number(m[0]),

          Number(m[1]),

          Number(m[2]),

          Number(m[3]),

          Number(m[4]),

          Number(m[5]),

        ];

      }

      return [m.mValueA, m.mValueB, m.mValueC, m.mValueD, m.mValueTX, m.mValueTY];

    }

  } catch (e) {}

  return echoMatrixFromBounds(item);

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



function echoPushTrackable(item, out, seen, indexHint) {

  if (!item) return;

  var type = item.typename;

  if (!echoIsTrackableType(type)) return;

  var uuid = echoEnsurePersistentId(item, indexHint);

  var matrix = echoReadMatrix(item);

  if (!matrix) return;

  var center = echoBoundsCenter(item);

  if (seen[uuid]) return;

  seen[uuid] = true;

  out.push({

    uuid: uuid,

    label: echoItemLabel(item),

    kind: type,

    geometricClass: echoGeometricClass(item),

    shape: echoPathShapeKind(item),

    matrix: matrix,

    center: center,

    geometrySig: echoGeometrySig(item),

  });

}



function echoScanCollection(coll, out, seen, startIndex) {

  if (!coll) return startIndex;

  var idx = startIndex;

  for (var i = 0; i < coll.length; i++) {

    echoPushTrackable(coll[i], out, seen, idx);

    idx++;

  }

  return idx;

}



function echoScanDocumentTree(doc, out, seen) {

  var idx = 0;

  idx = echoScanCollection(doc.pathItems, out, seen, idx);

  idx = echoScanCollection(doc.compoundPathItems, out, seen, idx);

  idx = echoScanCollection(doc.textFrames, out, seen, idx);

  idx = echoScanCollection(doc.placedItems, out, seen, idx);

  idx = echoScanCollection(doc.rasterItems, out, seen, idx);

  idx = echoScanCollection(doc.symbolItems, out, seen, idx);

  idx = echoScanCollection(doc.meshItems, out, seen, idx);

  idx = echoScanCollection(doc.pluginItems, out, seen, idx);

  echoWalkContainer(doc, out, seen);

  for (var li = 0; li < doc.layers.length; li++) {

    var layer = doc.layers[li];

    idx = echoScanCollection(layer.pathItems, out, seen, idx);

    idx = echoScanCollection(layer.compoundPathItems, out, seen, idx);

    idx = echoScanCollection(layer.textFrames, out, seen, idx);

    idx = echoScanCollection(layer.placedItems, out, seen, idx);

    idx = echoScanCollection(layer.rasterItems, out, seen, idx);

    echoWalkContainer(layer, out, seen);

  }

}



function echoWalkItem(item, out, seen) {

  if (!item) return;

  var type = item.typename;

  if (echoIsTrackableType(type)) {

    echoPushTrackable(item, out, seen, out.length);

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

    echoScanDocumentTree(doc, out, seen);

    return echoJson(out);

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoBoundsCenter(item) {

  try {

    var b = item.geometricBounds;

    if (!b || b.length < 4) return null;

    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

  } catch (e) {

    return null;

  }

}



function echoItemMatchesUuid(item, uuid) {

  if (!item || !uuid) return false;

  if (echoItemUuid(item) === uuid) return true;

  var noteId = echoNoteId(item);

  if (noteId && noteId === uuid) return true;

  return false;

}



function echoFindInCollection(coll, uuid) {

  if (!coll) return null;

  for (var i = 0; i < coll.length; i++) {

    if (echoItemMatchesUuid(coll[i], uuid)) return coll[i];

  }

  return null;

}



function echoFindItemByUuid(doc, uuid) {

  try {

    if (uuid && String(uuid).indexOf("syn:") !== 0 && String(uuid).indexOf("id:") !== 0 && doc.getPageItemFromUuid) {

      var byApi = doc.getPageItemFromUuid(uuid);

      if (byApi) return byApi;

    }

  } catch (e) {}

  var found = echoFindInCollection(doc.pathItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.compoundPathItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.textFrames, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.placedItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.rasterItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.symbolItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.meshItems, uuid);

  if (found) return found;

  found = echoFindInCollection(doc.pluginItems, uuid);

  if (found) return found;

  function walk(item) {

    if (!item) return null;

    if (echoIsTrackableType(item.typename) && echoItemMatchesUuid(item, uuid)) return item;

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

    found = echoFindInCollection(layer.pathItems, uuid);

    if (found) return found;

    found = echoFindInCollection(layer.compoundPathItems, uuid);

    if (found) return found;

    found = echoFindInCollection(layer.textFrames, uuid);

    if (found) return found;

    found = echoFindInCollection(layer.placedItems, uuid);

    if (found) return found;

    found = echoFindInCollection(layer.rasterItems, uuid);

    if (found) return found;

    for (var k = 0; k < layer.pageItems.length; k++) {

      var layerItem = walk(layer.pageItems[k]);

      if (layerItem) return layerItem;

    }

  }

  return null;

}



function echoApplyCenterPose(item, targetCenter) {

  if (!item || !targetCenter || targetCenter.length < 2) return false;

  var current = echoBoundsCenter(item);

  if (!current) return false;

  var dx = Number(targetCenter[0]) - current[0];

  var dy = Number(targetCenter[1]) - current[1];

  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return true;

  item.translate(dx, dy);

  return true;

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



function echoResetPreviewVisibility(doc) {

  var current = [];

  echoScanDocumentTree(doc, current, {});

  for (var i = 0; i < current.length; i++) {

    var item = echoFindItemByUuid(doc, current[i].uuid);

    if (!item) continue;

    try {

      item.hidden = false;

    } catch (e) {}

  }

}



function echoUnhideAll() {

  try {

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    echoResetPreviewVisibility(app.activeDocument);

    return echoJson({ ok: true });

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoPointTypeFromName(name) {

  if (name === "SMOOTH") return PointType.SMOOTH;

  if (name === "PLAIN") return PointType.PLAIN;

  return PointType.CORNER;

}



function echoExportPathGeometry(item) {

  if (!item || item.typename !== "PathItem") return null;

  try {

    var points = [];

    var pp = item.pathPoints;

    for (var i = 0; i < pp.length; i++) {

      points.push({

        anchor: [pp[i].anchor[0], pp[i].anchor[1]],

        leftDirection: [pp[i].leftDirection[0], pp[i].leftDirection[1]],

        rightDirection: [pp[i].rightDirection[0], pp[i].rightDirection[1]],

        pointType: String(pp[i].pointType),

      });

    }

    return { closed: !!item.closed, points: points };

  } catch (e) {

    return null;

  }

}



function echoApplyPathGeometry(item, geom) {

  if (!item || !geom || item.typename !== "PathItem" || !geom.points) return false;

  try {

    var target = geom.points;

    while (item.pathPoints.length > target.length) {

      item.pathPoints[item.pathPoints.length - 1].remove();

    }

    for (var i = 0; i < target.length; i++) {

      var pt;

      if (i < item.pathPoints.length) {

        pt = item.pathPoints[i];

      } else {

        pt = item.pathPoints.add();

      }

      pt.anchor = [target[i].anchor[0], target[i].anchor[1]];

      pt.leftDirection = [target[i].leftDirection[0], target[i].leftDirection[1]];

      pt.rightDirection = [target[i].rightDirection[0], target[i].rightDirection[1]];

      pt.pointType = echoPointTypeFromName(target[i].pointType);

    }

    item.closed = !!geom.closed;

    return true;

  } catch (e2) {

    return false;

  }

}



function echoExportCanvasGeometries() {

  try {

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    var doc = app.activeDocument;

    var out = [];

    var seen = {};

    echoScanDocumentTree(doc, out, seen);

    for (var i = 0; i < out.length; i++) {

      var row = out[i];

      var item = echoFindItemByUuid(doc, row.uuid);

      if (item) row.geometry = echoExportPathGeometry(item);

    }

    return echoJson(out);

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



function echoApplyLandState(payloadJson) {

  try {

    var payload = eval("(" + payloadJson + ")");

    if (!payload || !payload.assignments) return echoJson({ error: "bad_payload" });

    if (app.documents.length === 0) return echoJson({ error: "no_doc" });

    var doc = app.activeDocument;

    var previewOnly = Boolean(payload.previewOnly);

    if (!payload.assignments.length) {

      if (previewOnly) {

        echoResetPreviewVisibility(doc);

        var emptyCurrent = [];

        var emptySeen = {};

        echoScanDocumentTree(doc, emptyCurrent, emptySeen);

        var emptyHidden = 0;

        for (var e = 0; e < emptyCurrent.length; e++) {

          var hideItem = echoFindItemByUuid(doc, emptyCurrent[e].uuid);

          if (hideItem) {

            try {

              hideItem.hidden = true;

              emptyHidden++;

            } catch (eHide) {}

          }

        }

        return echoJson({

          applied: 0,

          removed: 0,

          hidden: emptyHidden,

          missing: 0,

          skipped: 0,

          geometries: 0,

          previewOnly: true,

        });

      }

      return echoJson({ error: "no_assignments" });

    }

    echoResetPreviewVisibility(doc);

    var keep = {};

    for (var i = 0; i < payload.assignments.length; i++) {

      var row = payload.assignments[i];

      keep[row.uuid] = {

        center: row.center || [row.matrix[4], row.matrix[5]],

        geometry: row.geometry || null,

      };

    }

    var current = [];

    var seen = {};

    echoScanDocumentTree(doc, current, seen);

    var applied = 0;

    var missing = 0;

    var skipped = 0;

    var geometries = 0;

    for (var uuid in keep) {

      if (!keep.hasOwnProperty(uuid)) continue;

      var poseItem = echoFindItemByUuid(doc, uuid);

      if (!poseItem) {

        missing++;

        continue;

      }

      try {

        poseItem.hidden = false;

        var pose = keep[uuid];

        var didPose = false;

        if (pose.geometry) {

          if (echoApplyPathGeometry(poseItem, pose.geometry)) {

            geometries++;

            didPose = true;

          }

        }

        if (!didPose && pose.center) {

          didPose = echoApplyCenterPose(poseItem, pose.center);

        }

        if (didPose) {

          applied++;

        } else {

          skipped++;

        }

      } catch (ePose) {

        skipped++;

      }

    }

    var removed = 0;

    var hidden = 0;

    for (var j = 0; j < current.length; j++) {

      if (!keep[current[j].uuid]) {

        var doomed = echoFindItemByUuid(doc, current[j].uuid);

        if (doomed) {

          try {

            if (previewOnly) {

              doomed.hidden = true;

              hidden++;

            } else {

              doomed.remove();

              removed++;

            }

          } catch (e2) {}

        }

      }

    }

    return echoJson({
      applied: applied,
      removed: removed,
      hidden: hidden,
      missing: missing,
      skipped: skipped,
      geometries: geometries,
      previewOnly: previewOnly,
    });

  } catch (e) {

    return echoJson({ error: String(e) });

  }

}



// Export a bounded still without altering the document or selection.
function echoCaptureChroniclePng() {
  try {
    if (!app.documents.length) return echoJson({ error: "No document" });
    var doc = app.activeDocument;
    var bounds = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
    var width = Math.abs(bounds[2] - bounds[0]);
    var height = Math.abs(bounds[1] - bounds[3]);
    var file = new File(Folder.temp.fsName + "/esi-chronicle-" + new Date().getTime() + ".png");
    var options = new ExportOptionsPNG24();
    options.artBoardClipping = true;
    options.transparency = false;
    options.antiAliasing = true;
    options.horizontalScale = options.verticalScale = Math.min(100, 1280 / Math.max(width, height, 1) * 100);
    doc.exportFile(file, ExportType.PNG24, options);
    return echoJson({ path: file.fsName });
  } catch (e) { return echoJson({ error: String(e) }); }
}
