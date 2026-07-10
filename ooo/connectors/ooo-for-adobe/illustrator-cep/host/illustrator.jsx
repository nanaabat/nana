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

function echoReadEsiConfig() {
  try {
    var f = new File(echoHomeDir() + "/.esi/config.json");
    if (!f.exists) return echoJson({ error: "no_config" });
    f.open("r");
    f.encoding = "UTF-8";
    var txt = f.read();
    f.close();
    return txt;
  } catch (e) {
    return echoJson({ error: String(e) });
  }
}

function echoGetDocInfo() {
  try {
    if (app.documents.length === 0) return echoJson({ error: "no_doc" });
    var doc = app.activeDocument;
    var info = { name: doc.name, saved: doc.saved };
    if (doc.saved) info.path = doc.fullName.fsName;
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

function echoListPaths() {
  try {
    if (app.documents.length === 0) return echoJson([]);
    var doc = app.activeDocument;
    var out = [];
    function walk(item) {
      if (item.typename === "PathItem") {
        var m = item.matrix;
        out.push({
          uuid: String(item.uuid),
          label: item.name || "path",
          matrix: [m.mValueA, m.mValueB, m.mValueC, m.mValueD, m.mValueTX, m.mValueTY],
        });
      } else if (item.typename === "GroupItem") {
        for (var i = 0; i < item.pageItems.length; i++) walk(item.pageItems[i]);
      }
    }
    for (var j = 0; j < doc.pageItems.length; j++) walk(doc.pageItems[j]);
    return echoJson(out);
  } catch (e) {
    return echoJson({ error: String(e) });
  }
}

function echoFindPathByUuid(doc, uuid) {
  function walk(item) {
    if (item.typename === "PathItem" && String(item.uuid) === uuid) return item;
    if (item.typename === "GroupItem") {
      for (var i = 0; i < item.pageItems.length; i++) {
        var found = walk(item.pageItems[i]);
        if (found) return found;
      }
    }
    return null;
  }
  for (var j = 0; j < doc.pageItems.length; j++) {
    var f = walk(doc.pageItems[j]);
    if (f) return f;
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
      var item = echoFindPathByUuid(doc, row.uuid);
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
