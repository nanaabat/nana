/* global module */
(function (root) {
  var FILE_NAME = "seals.json";

  function sanitizeName(raw) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (!s) return null;
    if (s.length > 80) s = s.substring(0, 80).trim();
    return s || null;
  }

  function storeDir() {
    var path = require("path");
    var home = process.env.USERPROFILE || process.env.HOME || "";
    return path.join(home, ".esi", "echo-illustrator");
  }

  function filePath() {
    var path = require("path");
    return path.join(storeDir(), FILE_NAME);
  }

  function loadAll() {
    try {
      var fs = require("fs");
      var p = filePath();
      if (!fs.existsSync(p)) return [];
      var raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim();
      var parsed = JSON.parse(raw);
      return parsed instanceof Array ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveAll(all) {
    var fs = require("fs");
    var path = require("path");
    fs.mkdirSync(storeDir(), { recursive: true });
    var tmp = path.join(storeDir(), ".seals-tmp-" + Date.now() + ".json");
    fs.writeFileSync(tmp, JSON.stringify(all, null, 2), "utf8");
    fs.copyFileSync(tmp, filePath());
    try {
      fs.unlinkSync(tmp);
    } catch (e) {}
  }

  function upsert(entry) {
    var name = sanitizeName(entry && entry.name);
    if (!entry || !entry.project_id || !entry.record_id || !name) return null;
    var all = loadAll();
    var next = [];
    for (var i = 0; i < all.length; i++) {
      var row = all[i];
      if (row.project_id === entry.project_id && row.record_id === entry.record_id) continue;
      next.push(row);
    }
    var stored = {
      project_id: entry.project_id,
      timeline_id: entry.timeline_id || "tl_main",
      record_id: entry.record_id,
      name: name,
      sealed_at: entry.sealed_at || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      sheet_id: entry.sheet_id || null,
      sheet_path: entry.sheet_path || null,
    };
    next.push(stored);
    saveAll(next);
    return stored;
  }

  function forProject(projectId) {
    if (!projectId) return [];
    return loadAll()
      .filter(function (row) {
        return row.project_id === projectId;
      })
      .sort(function (a, b) {
        return String(a.sealed_at || "").localeCompare(String(b.sealed_at || ""));
      });
  }

  var api = {
    sanitizeName: sanitizeName,
    upsert: upsert,
    forProject: forProject,
    loadAll: loadAll,
  };

  root.DoodSeals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
