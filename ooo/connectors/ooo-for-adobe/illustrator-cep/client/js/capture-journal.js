/**
 * Illustrator CEP offline capture journal - mirrors Rhino CaptureJournal.
 * Path: %LOCALAPPDATA%/Ooo/capture-journal-illustrator/{vaultId}.jsonl
 * (Node fs via CEP; no-ops gracefully when fs is unavailable.)
 */
(function (global) {
  "use strict";

  var WARN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
  var MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
  var MAX_ITEMS = 500;

  function rootDir() {
    try {
      var path = require("path");
      var base =
        process.env.LOCALAPPDATA ||
        process.env.USERPROFILE ||
        process.env.HOME ||
        "";
      if (!base) return null;
      return path.join(base, "Ooo", "capture-journal-illustrator");
    } catch (e) {
      return null;
    }
  }

  function sanitize(vaultId) {
    return String(vaultId || "unknown").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
  }

  function pathFor(vaultId) {
    var root = rootDir();
    if (!root) return null;
    var path = require("path");
    return path.join(root, sanitize(vaultId) + ".jsonl");
  }

  function readAll(filePath) {
    var fs = require("fs");
    if (!filePath || !fs.existsSync(filePath)) return [];
    var lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
    var items = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      try {
        var item = JSON.parse(line);
        if (item && item.record_id) items.push(item);
      } catch (e) {
        /* skip corrupt */
      }
    }
    return items;
  }

  function writeAll(filePath, items) {
    var fs = require("fs");
    var path = require("path");
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!items.length) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return;
    }
    var body = items.map(function (it) { return JSON.stringify(it); }).join("\n") + "\n";
    fs.writeFileSync(filePath, body, "utf8");
  }

  function enforceCaps(items) {
    var cutoff = Date.now() - MAX_AGE_MS;
    items = items.filter(function (it) {
      var t = Date.parse(it.enqueued_utc || "");
      return !t || t >= cutoff;
    });
    if (items.length > MAX_ITEMS) {
      items.sort(function (a, b) {
        return String(a.enqueued_utc || "").localeCompare(String(b.enqueued_utc || ""));
      });
      items = items.slice(items.length - MAX_ITEMS);
    }
    return items;
  }

  function enqueue(vaultId, recordId, timelineId, predecessor, record, label, lastError) {
    var filePath = pathFor(vaultId);
    if (!filePath) return false;
    try {
      var items = readAll(filePath).filter(function (it) {
        return it.record_id !== recordId;
      });
      items.push({
        vault_id: vaultId,
        record_id: recordId,
        timeline_id: timelineId || "tl_main",
        predecessor: predecessor || null,
        payload: record,
        label: label || null,
        enqueued_utc: new Date().toISOString(),
        attempts: 0,
        next_retry_utc: new Date().toISOString(),
        last_error: lastError || null,
      });
      writeAll(filePath, enforceCaps(items));
      return true;
    } catch (e) {
      return false;
    }
  }

  function pendingCount(vaultId) {
    try {
      if (vaultId) return readAll(pathFor(vaultId)).length;
      var fs = require("fs");
      var root = rootDir();
      if (!root || !fs.existsSync(root)) return 0;
      var total = 0;
      fs.readdirSync(root).forEach(function (name) {
        if (!/\.jsonl$/i.test(name)) return;
        total += readAll(require("path").join(root, name)).length;
      });
      return total;
    } catch (e) {
      return 0;
    }
  }

  function peekOrdered(vaultId, max) {
    var items = readAll(pathFor(vaultId));
    items.sort(function (a, b) {
      return String(a.enqueued_utc || "").localeCompare(String(b.enqueued_utc || ""));
    });
    return items.slice(0, max || 100);
  }

  function vaultIdsWithPending() {
    try {
      var fs = require("fs");
      var path = require("path");
      var root = rootDir();
      if (!root || !fs.existsSync(root)) return [];
      return fs.readdirSync(root)
        .filter(function (n) { return /\.jsonl$/i.test(n); })
        .map(function (n) { return n.replace(/\.jsonl$/i, ""); })
        .filter(function (id) { return readAll(path.join(root, id + ".jsonl")).length > 0; });
    } catch (e) {
      return [];
    }
  }

  function remove(vaultId, recordId) {
    var filePath = pathFor(vaultId);
    if (!filePath) return;
    try {
      var items = readAll(filePath).filter(function (it) {
        return it.record_id !== recordId;
      });
      writeAll(filePath, items);
    } catch (e) {}
  }

  function markAttempt(vaultId, recordId, error, backoffMs) {
    var filePath = pathFor(vaultId);
    if (!filePath) return;
    try {
      var items = readAll(filePath);
      var changed = false;
      items.forEach(function (it) {
        if (it.record_id !== recordId) return;
        it.attempts = (it.attempts || 0) + 1;
        it.last_error = error || null;
        it.next_retry_utc = new Date(Date.now() + (backoffMs || 2000)).toISOString();
        changed = true;
      });
      if (changed) writeAll(filePath, items);
    } catch (e) {}
  }

  function clearVault(vaultId) {
    var filePath = pathFor(vaultId);
    if (!filePath) return;
    try {
      var fs = require("fs");
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) {}
  }

  function statusLine(vaultId) {
    var n = pendingCount(vaultId);
    if (n <= 0) return "";
    var items = peekOrdered(vaultId, 1);
    var ageNote = "";
    if (items[0] && items[0].enqueued_utc) {
      var age = Date.now() - Date.parse(items[0].enqueued_utc);
      if (age >= WARN_AGE_MS) ageNote = "; warn: queued over 7 days";
    }
    return (n === 1 ? "Queued locally (1)" : "Queued locally (" + n + ")") + ageNote;
  }

  function isTransportError(err) {
    if (err && err.transport === true) return true;
    var msg = err && err.message ? err.message : String(err || "");
    return (
      /failed to fetch|network|ECONNREFUSED|ENOTFOUND|timed out|timeout|502|503|504|unreachable/i.test(msg)
    );
  }

  /**
   * Submit to Core, or enqueue on transport failure.
   * @returns {Promise<{queued:boolean, record_id:string, timeline_head:string, response?:object}>}
   */
  function submitOrQueue(client, vaultId, record, timelineHead) {
    var recordId = (record && record.id) || "";
    var timelineId = (record && record.timeline_id) || "tl_main";
    var predecessor = timelineHead || null;
    var label =
      (record && record.summary && record.summary.label) ||
      (record && record.label) ||
      "illustrator edit";

    if (pendingCount(vaultId) > 0) {
      enqueue(vaultId, recordId, timelineId, predecessor, record, label, "backlog");
      return Promise.resolve({
        queued: true,
        record_id: recordId,
        timeline_head: recordId,
      });
    }

    return client.submitRecord(vaultId, record).then(
      function (submitted) {
        return {
          queued: false,
          record_id: (submitted && submitted.record_id) || recordId,
          timeline_head:
            (submitted && (submitted.timeline_head || submitted.record_id)) || recordId,
          response: submitted,
        };
      },
      function (err) {
        if (!isTransportError(err)) throw err;
        enqueue(vaultId, recordId, timelineId, predecessor, record, label, err.message || String(err));
        return {
          queued: true,
          record_id: recordId,
          timeline_head: recordId,
        };
      }
    );
  }

  function backoffMs(attempts) {
    var table = [2000, 5000, 10000, 30000];
    if (attempts < 0) attempts = 0;
    if (attempts >= table.length) return table[table.length - 1];
    return table[attempts];
  }

  /**
   * Flush pending journal items for one vault (or all).
   * @returns {Promise<{flushed:number, failures:number}>}
   */
  function flush(client, vaultId) {
    if (!client) return Promise.resolve({ flushed: 0, failures: 0 });
    var vaults = vaultId ? [vaultId] : vaultIdsWithPending();
    var flushed = 0;
    var failures = 0;
    var chain = Promise.resolve();

    vaults.forEach(function (vid) {
      peekOrdered(vid, 40).forEach(function (item) {
        chain = chain.then(function () {
          var payload = item.payload;
          if (!payload) {
            remove(vid, item.record_id);
            return;
          }
          return client.submitRecord(vid, payload).then(
            function (submitted) {
              remove(vid, item.record_id);
              flushed++;
              return submitted;
            },
            function (err) {
              failures++;
              markAttempt(vid, item.record_id, err.message || String(err), backoffMs(item.attempts || 0));
            }
          );
        });
      });
    });

    return chain.then(function () {
      return { flushed: flushed, failures: failures };
    });
  }

  global.OooCaptureJournal = {
    enqueue: enqueue,
    pendingCount: pendingCount,
    peekOrdered: peekOrdered,
    vaultIdsWithPending: vaultIdsWithPending,
    remove: remove,
    clearVault: clearVault,
    statusLine: statusLine,
    submitOrQueue: submitOrQueue,
    flush: flush,
  };
})(typeof window !== "undefined" ? window : this);
