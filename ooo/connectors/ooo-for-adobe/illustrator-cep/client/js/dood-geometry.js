/* global module */
(function (root) {
  function storeDir(projectId) {
    var path = require("path");
    var home = process.env.USERPROFILE || process.env.HOME || "";
    var safe = String(projectId || "unknown").replace(/[^a-zA-Z0-9._-]/g, "_");
    return path.join(home, ".esi", "echo-illustrator", "geom", safe);
  }

  function filePath(projectId, recordId) {
    var path = require("path");
    var safeRec = String(recordId || "unknown").replace(/[^a-zA-Z0-9._-]/g, "_");
    return path.join(storeDir(projectId), safeRec + ".json");
  }

  function snapshotFromExport(rows) {
    var byUuid = {};
    if (!(rows instanceof Array)) return byUuid;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (!row || !row.uuid || !row.geometry) continue;
      byUuid[row.uuid] = row.geometry;
    }
    return byUuid;
  }

  function saveSnapshot(projectId, recordId, byUuid) {
    if (!projectId || !recordId || !byUuid) return false;
    try {
      var fs = require("fs");
      var path = require("path");
      var dir = storeDir(projectId);
      fs.mkdirSync(dir, { recursive: true });
      var tmp = path.join(dir, ".tmp-" + Date.now() + ".json");
      fs.writeFileSync(tmp, JSON.stringify(byUuid), "utf8");
      fs.copyFileSync(tmp, filePath(projectId, recordId));
      try {
        fs.unlinkSync(tmp);
      } catch (e) {}
      return true;
    } catch (e2) {
      return false;
    }
  }

  function loadSnapshot(projectId, recordId) {
    try {
      var fs = require("fs");
      var p = filePath(projectId, recordId);
      if (!fs.existsSync(p)) return null;
      var parsed = JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function attach(assignments, byUuid) {
    if (!byUuid || !(assignments instanceof Array)) return assignments || [];
    return assignments.map(function (row) {
      if (!row || !row.uuid || !byUuid[row.uuid]) return row;
      var next = {};
      for (var k in row) {
        if (row.hasOwnProperty(k)) next[k] = row[k];
      }
      next.geometry = byUuid[row.uuid];
      return next;
    });
  }

  var api = {
    snapshotFromExport: snapshotFromExport,
    saveSnapshot: saveSnapshot,
    loadSnapshot: loadSnapshot,
    attach: attach,
  };

  root.DoodGeometry = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
