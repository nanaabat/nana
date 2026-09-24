/* global module */
/**
 * Local Seal store for Dood Illustrator (~/.esi/dood-illustrator/seals.json).
 *
 * Seal = named tip of the timeline (a landable moment). Creating a Seal never
 * Lands and never touches the canvas. Default name is the date + time; the
 * user can rename later. Same store shape as Rhino SealStore so Esi mirrors
 * (/api/ooo/seals) upsert by (vault_id, tip_record_id).
 */
(function (root) {
  var FILE_NAME = "seals.json";
  var LEGACY_DIR = "echo-illustrator";
  var DIR = "dood-illustrator";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function sanitizeName(raw) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (!s) return null;
    if (s.length > 80) s = s.substring(0, 80).trim();
    return s || null;
  }

  function two(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /** "Sep 23, 2026 · 7:12 PM" - readable in the panel, on Esi, and in a file list. */
  function formatDateTime(d) {
    d = d || new Date();
    var h = d.getHours();
    var ampm = h >= 12 ? "PM" : "AM";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear() + " · " + h12 + ":" + two(d.getMinutes()) + " " + ampm;
  }

  function defaultSealName(d) {
    return formatDateTime(d);
  }

  /** Vault name defaults to the date unless the user renames it. */
  function defaultVaultName(d) {
    return formatDateTime(d);
  }

  function homeDir() {
    return process.env.USERPROFILE || process.env.HOME || "";
  }

  function storeDir() {
    var path = require("path");
    return path.join(homeDir(), ".esi", DIR);
  }

  function legacyStoreDir() {
    var path = require("path");
    return path.join(homeDir(), ".esi", LEGACY_DIR);
  }

  function filePath() {
    var path = require("path");
    return path.join(storeDir(), FILE_NAME);
  }

  function readJsonArray(p) {
    try {
      var fs = require("fs");
      if (!fs.existsSync(p)) return null;
      var raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim();
      var parsed = JSON.parse(raw);
      return parsed instanceof Array ? parsed : [];
    } catch (e) {
      return null;
    }
  }

  function loadAll() {
    var current = readJsonArray(filePath());
    if (current) return current;
    // One-time migration from the Echo-era folder.
    try {
      var path = require("path");
      var legacy = readJsonArray(path.join(legacyStoreDir(), FILE_NAME));
      if (legacy && legacy.length) {
        saveAll(legacy);
        return legacy;
      }
    } catch (e) {}
    return [];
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
    var name = sanitizeName(entry && entry.name) || defaultSealName();
    if (!entry || !entry.project_id || !entry.record_id) return null;
    var all = loadAll();
    var next = [];
    var previous = null;
    for (var i = 0; i < all.length; i++) {
      var row = all[i];
      if (row.project_id === entry.project_id && row.record_id === entry.record_id) {
        previous = row;
        continue;
      }
      next.push(row);
    }
    var stored = {
      project_id: entry.project_id,
      timeline_id: entry.timeline_id || "tl_main",
      record_id: entry.record_id,
      name: name,
      sealed_at: (previous && previous.sealed_at) || entry.sealed_at || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      sheet_id: entry.sheet_id || (previous && previous.sheet_id) || null,
      sheet_path: entry.sheet_path || (previous && previous.sheet_path) || null,
      span_from_record_id: entry.span_from_record_id || (previous && previous.span_from_record_id) || null,
      esi_seal_id: entry.esi_seal_id || (previous && previous.esi_seal_id) || null,
      host_tool: "illustrator",
    };
    next.push(stored);
    saveAll(next);
    return stored;
  }

  function rename(projectId, recordId, newName) {
    var name = sanitizeName(newName);
    if (!name) return null;
    var all = loadAll();
    for (var i = 0; i < all.length; i++) {
      if (all[i].project_id === projectId && all[i].record_id === recordId) {
        all[i].name = name;
        saveAll(all);
        return all[i];
      }
    }
    return null;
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

  function findByRecord(projectId, recordId) {
    var rows = forProject(projectId);
    for (var i = 0; i < rows.length; i++) if (rows[i].record_id === recordId) return rows[i];
    return null;
  }

  /** Merge Esi rows (name, seal id) into the local store so both hosts agree. */
  function mergeRemote(projectId, remoteSeals) {
    if (!projectId || !(remoteSeals instanceof Array)) return forProject(projectId);
    var all = loadAll();
    var byRecord = {};
    for (var i = 0; i < all.length; i++) {
      if (all[i].project_id === projectId) byRecord[all[i].record_id] = all[i];
    }
    var changed = false;
    remoteSeals.forEach(function (r) {
      var tip = r.tip_record_id || r.record_id;
      if (!tip) return;
      var local = byRecord[tip];
      if (!local) {
        all.push({
          project_id: projectId,
          timeline_id: r.timeline_id || "tl_main",
          record_id: tip,
          name: sanitizeName(r.name) || defaultSealName(),
          sealed_at: r.sealed_at || r.created_at || new Date().toISOString(),
          sheet_id: r.sheet_id || null,
          sheet_path: r.sheet_path || null,
          span_from_record_id: r.span_from_record_id || null,
          esi_seal_id: r.id || null,
          host_tool: "illustrator",
        });
        changed = true;
      } else {
        if (r.id && local.esi_seal_id !== r.id) {
          local.esi_seal_id = r.id;
          changed = true;
        }
        var remoteName = sanitizeName(r.name);
        if (remoteName && remoteName !== local.name && r.updated_at && (!local.renamed_at || r.updated_at > local.renamed_at)) {
          local.name = remoteName;
          changed = true;
        }
      }
    });
    if (changed) saveAll(all);
    return forProject(projectId);
  }

  var api = {
    sanitizeName: sanitizeName,
    formatDateTime: formatDateTime,
    defaultSealName: defaultSealName,
    defaultVaultName: defaultVaultName,
    upsert: upsert,
    rename: rename,
    forProject: forProject,
    findByRecord: findByRecord,
    mergeRemote: mergeRemote,
    loadAll: loadAll,
    storeDir: storeDir,
  };

  root.DoodSeals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
