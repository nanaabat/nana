/* global CSInterface, DoodHttp, DoodDiff, DoodCanvasTruth, DoodSeals, DoodVaultSheet, DoodTheme, OooCaptureJournal, DoudCollabBranch */
/**
 * Dood for Illustrator - panel orchestration.
 *
 * Laws carried over from Rhino Dood 1.8.52:
 *   - Canvas truth: one variable says which moment the canvas IS (DoodCanvasTruth).
 *   - Click / hover = Here overlay (Echo stage). Never Lands. Working geometry is
 *     only rewritten by Land (button) or lazily on the first edit made while a
 *     past moment is on stage.
 *   - Seal never Lands. Seal = name the tip; default name is date + time.
 *   - Modeling never waits on the network: capture is local diff first, Core
 *     submit / Esi mirror after, journal when offline.
 *   - Geometry never hallucinates: every record carries content-addressed
 *     geometry (Core pool) so Land / preview rebuild exact shapes, not poses.
 *   - Device permit (Law 8): one lease per machine per Esi profile. GoTrue is
 *     used once to mint it, never on capture.
 */
(function () {
  "use strict";

  var PANEL_VERSION = "2.0.6";
  var ENGINE_PROFILE = "OOO-ECHO-r1";
  var PROTOCOL = "1.0.0-mvp";
  var TIMELINE_ID = "tl_main";
  var HOST_TOOL = "illustrator";
  var ACTOR = "illustrator-user";
  var POLL_MIN_MS = 700;
  var POLL_MAX_MS = 4000;
  var HISTORY_REFRESH_MIN_MS = 1500;
  var PULL_CACHE_MAX = 80;
  var DRILL_PREFETCH_CAP = 40;
  var MIRROR_FLUSH_MS = 4000;
  var MIRROR_BATCH_MAX = 25;
  var HOVER_DELAY_MS = 140;
  var HOVER_LEAVE_MS = 260;

  var cs = new CSInterface();
  var truth = DoodCanvasTruth.create();

  var state = {
    projectId: null,
    esiProjectId: null,
    esiProjectUrl: null,
    vaultTitle: null,
    genesisRecordId: null,
    connectedDocumentPath: null,
    connectedDocumentName: null,
    connectedDocumentKey: null,
    historyEntries: [],
    seals: [],
    listView: "seals",
    drillTipId: null,
    drillLabel: null,
    selectedRecordId: null,
    suppressCapture: false,
    busy: false,
    connecting: false,
    landedLabel: null,
    lastDiff: null,
    lastLabel: null,
    pollMs: POLL_MIN_MS,
    sessionReady: false,
    sessionUserId: null,
    actorHandle: null,
    membershipRole: null,
    timelineId: "tl_main",
    workingBranch: "main",
    readOnly: false,
    lastError: null,
    linkedVaults: [],
    vaultSheets: [],
    pendingDocName: null,
    suppressIdentity: false,
  };

  function writeTimeline() {
    return state.timelineId || TIMELINE_ID;
  }

  function actorName() {
    return state.actorHandle || ACTOR;
  }

  function branchName() {
    return state.workingBranch || "main";
  }

  function branchKind() {
    return branchName() === "main" ? "main" : "branch";
  }

  function applyWriteLane(role, existingTimelineId) {
    var Collab = window.DoudCollabBranch;
    if (!Collab) {
      state.membershipRole = role || null;
      return;
    }
    var lane = Collab.resolveWriteLane({
      role: role,
      userId: state.sessionUserId,
      actorHandle: state.actorHandle,
      existingTimelineId: existingTimelineId,
      fallback: ACTOR,
    });
    state.membershipRole = role || null;
    state.timelineId = lane.timelineId;
    state.workingBranch = lane.branchName;
    state.actorHandle = lane.actorLabel;
    state.readOnly = lane.readOnly;
  }

  function applyLaneFromLinked(vaultId, existingTimelineId) {
    var id = String(vaultId || "");
    var list = state.linkedVaults || [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (!v || String(v.vault_id) !== id) continue;
      applyWriteLane(v.membership_role || state.membershipRole, existingTimelineId || v.timeline_id);
      return true;
    }
    applyWriteLane(state.membershipRole, existingTimelineId);
    return false;
  }

  /** canvas map (key -> scan entry) and the same map as of the timeline head. */
  var canvas = {};
  var tipState = {};
  var nodeByKey = {};
  var pullCache = {};
  var pullCacheOrder = [];
  var geomCache = {};

  var oooClient = null;
  var esiConfig = null;
  var captureTimer = null;
  var docWatchTimer = null;
  var hoverTimer = null;
  var leaveTimer = null;
  var mirrorTimer = null;
  var mirrorFlushing = null;
  var mirrorQueue = { events: [], moments: [] };

  /* ------------------------------------------------------------------ utils */

  function $(id) {
    return document.getElementById(id);
  }

  function setStatus(text, kind) {
    var el = $("status");
    if (!el) return;
    el.textContent = text || "";
    el.setAttribute("data-kind", kind || "info");
  }

  function setDot(kind) {
    var el = $("conn-dot");
    if (el) el.setAttribute("data-state", kind);
  }

  function isoNow() {
    return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  function mintRecordId() {
    var n = Math.floor(1000 + Math.random() * 9000);
    var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    return "rec_" + stamp + n;
  }

  function nodeRequire(name) {
    return DoodHttp._nodeRequire(name);
  }

  function evalHost(fn, args) {
    return new Promise(function (resolve, reject) {
      var call;
      if (args === undefined || args === null) call = fn + "()";
      else if (args instanceof Array) {
        call =
          fn +
          "(" +
          args
            .map(function (a) {
              return JSON.stringify(a);
            })
            .join(",") +
          ")";
      } else call = fn + "(" + JSON.stringify(args) + ")";
      cs.evalScript(call, function (result) {
        if (result === "EvalScript error.") {
          reject(new Error("Illustrator script error in " + fn));
          return;
        }
        resolve(result);
      });
    });
  }

  function evalHostJson(fn, args) {
    return evalHost(fn, args).then(function (raw) {
      var parsed = DoodHttp.parseJsonSafe(raw);
      if (parsed === null) throw new Error("Illustrator returned no data for " + fn);
      if (parsed && parsed.error) {
        var err = new Error(String(parsed.error));
        err.hostCode = parsed.error;
        throw err;
      }
      return parsed;
    });
  }

  function identityMatrix() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  /** Illustrator [a b c d tx ty] with the bounds center as translation -> OOO row-major 4x4. */
  function poseMatrix(row) {
    var ai = row.matrix || [1, 0, 0, 1, 0, 0];
    var m = [ai[0], ai[2], 0, ai[4], ai[1], ai[3], 0, ai[5], 0, 0, 1, 0, 0, 0, 0, 1];
    if (row.center && row.center.length >= 2) {
      m[3] = row.center[0];
      m[7] = row.center[1];
    }
    return m;
  }

  function centerOf(m) {
    if (!m || m.length < 16) return null;
    return [m[3], m[7]];
  }

  function sha256Hex(text) {
    var crypto = nodeRequire("crypto");
    if (!crypto) return null;
    return crypto.createHash("sha256").update(text, "utf8").digest("hex");
  }

  function utf8Base64(text) {
    if (typeof Buffer !== "undefined") return Buffer.from(text, "utf8").toString("base64");
    return btoa(unescape(encodeURIComponent(text)));
  }

  function utf8Length(text) {
    if (typeof Buffer !== "undefined") return Buffer.byteLength(text, "utf8");
    return unescape(encodeURIComponent(text)).length;
  }

  /* ----------------------------------------------------------- Esi config */

  function homeDir() {
    return process.env.USERPROFILE || process.env.HOME || "";
  }

  function esiHomeDir() {
    var path = nodeRequire("path");
    return path && homeDir() ? path.join(homeDir(), ".esi") : "";
  }

  function resolveProfileId(appUrl) {
    var raw = String(appUrl || "").trim();
    var host = raw.toLowerCase();
    try {
      if (raw.indexOf("://") < 0) raw = "https://" + raw;
      host = new URL(raw).hostname.toLowerCase();
    } catch (e) {
      host = raw.replace(/^https?:\/\//, "").split("/")[0] || raw;
    }
    if (host === "esi-test.vercel.app" || host.indexOf("esi-test") === 0 || host.indexOf("m7k9n2") === 0) return "esi-test";
    if (host === "tryesi.com" || host === "www.tryesi.com" || host.indexOf("p4x2q8") === 0 || host.indexOf("tryesi") >= 0) return "tryesi";
    return host.replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "unknown";
  }

  function readJsonFile(p) {
    try {
      var fs = nodeRequire("fs");
      if (!fs || !p || !fs.existsSync(p)) return null;
      var raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim();
      if (!raw || raw.charAt(0) !== "{") return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function writeJsonAtomic(p, obj) {
    var fs = nodeRequire("fs");
    var path = nodeRequire("path");
    if (!fs || !path) return false;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    var tmp = p + ".tmp-" + Date.now();
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
    fs.copyFileSync(tmp, p);
    try {
      fs.unlinkSync(tmp);
    } catch (e) {}
    return true;
  }

  function configUsable(cfg) {
    if (!cfg || !cfg.appUrl) return false;
    return Boolean((cfg.deviceLeaseToken && String(cfg.deviceLeaseToken).trim()) || (cfg.accessToken && String(cfg.accessToken).trim()));
  }

  /**
   * Prefer the profile file (shared with Rhino / Desk) over config.json so a
   * lease minted by another host is reused here. Law 8: one permit per machine.
   */
  function readConfig() {
    var path = nodeRequire("path");
    var home = esiHomeDir();
    if (!path || !home) return Promise.resolve(null);
    var active = readJsonFile(path.join(home, "config.json"));
    var profileId = active ? active.activeProfile || resolveProfileId(active.appUrl) : null;
    var profile = profileId ? readJsonFile(path.join(home, "profiles", profileId + ".json")) : null;
    var merged = null;
    if (profile && configUsable(profile)) merged = profile;
    else if (active && configUsable(active)) merged = active;
    if (!merged && !active) {
      // Newest profile on disk (setup ran for one host, panel opened first).
      try {
        var fs = nodeRequire("fs");
        var dir = path.join(home, "profiles");
        if (fs.existsSync(dir)) {
          var best = null;
          fs.readdirSync(dir).forEach(function (name) {
            if (!/\.json$/i.test(name)) return;
            var p = path.join(dir, name);
            var st = fs.statSync(p);
            var cfg = readJsonFile(p);
            if (cfg && configUsable(cfg) && (!best || st.mtimeMs > best.mtime)) best = { cfg: cfg, mtime: st.mtimeMs };
          });
          if (best) merged = best.cfg;
        }
      } catch (e) {}
    }
    if (merged) return Promise.resolve(merged);
    // ExtendScript fallback (Node disabled).
    return evalHost("doodReadEsiConfig").then(function (raw) {
      var cfg = DoodHttp.parseJsonSafe(raw);
      return cfg && !cfg.error && configUsable(cfg) ? cfg : null;
    });
  }

  function writeConfig(cfg) {
    try {
      var path = nodeRequire("path");
      var home = esiHomeDir();
      if (!path || !home) return;
      var profileId = resolveProfileId(cfg.appUrl);
      cfg.activeProfile = profileId;
      writeJsonAtomic(path.join(home, "profiles", profileId + ".json"), cfg);
      var cfgPath = path.join(home, "config.json");
      var cur = readJsonFile(cfgPath);
      var curId = cur ? cur.activeProfile || resolveProfileId(cur.appUrl) : null;
      if (!curId || curId === profileId) writeJsonAtomic(cfgPath, cfg);
    } catch (e) {}
    esiConfig = cfg;
  }

  function hasLiveLease(cfg) {
    var api = window.EchoDeviceLease;
    if (api && api.hasLiveDeviceLease) return api.hasLiveDeviceLease(cfg);
    var lease = cfg && typeof cfg.deviceLeaseToken === "string" ? cfg.deviceLeaseToken.trim() : "";
    if (!lease) return false;
    var exp = cfg.deviceLeaseExpiresAt ? Date.parse(cfg.deviceLeaseExpiresAt) : NaN;
    return isFinite(exp) ? exp > Date.now() : true;
  }

  function authHeaders(cfg) {
    var api = window.EchoDeviceLease;
    if (api && api.authHeaders) return api.authHeaders(cfg);
    var h = {};
    if (cfg && cfg.deviceLeaseToken) h["x-echo-device-lease"] = String(cfg.deviceLeaseToken).trim();
    if (!hasLiveLease(cfg) && cfg && cfg.accessToken) h.Authorization = "Bearer " + String(cfg.accessToken).trim();
    return h;
  }

  function tokenLive(accessToken) {
    try {
      var parts = String(accessToken).split(".");
      if (parts.length < 2) return false;
      var payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (payload.length % 4) payload += "=";
      var json = JSON.parse(atob(payload));
      return Boolean(json.exp) && json.exp * 1000 > Date.now() + 30000;
    } catch (e) {
      return false;
    }
  }

  function appUrl() {
    return String(esiConfig && esiConfig.appUrl ? esiConfig.appUrl : "").replace(/\/+$/, "");
  }

  function esiRequest(path, init) {
    init = init || {};
    var headers = Object.assign({ "Content-Type": "application/json", Accept: "application/json" }, authHeaders(esiConfig), init.headers || {});
    return DoodHttp.request(appUrl() + path, {
      method: init.method || "GET",
      headers: headers,
      body: init.body == null ? null : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
      timeoutMs: init.timeoutMs,
    });
  }

  function esiJson(path, init) {
    return esiRequest(path, init).then(function (res) {
      if (!res.ok) {
        var detail = res.json && (res.json.message || res.json.error) ? String(res.json.message || res.json.error) : "";
        var err = new Error("Esi " + res.status + (detail ? ": " + detail : ""));
        err.status = res.status;
        err.body = res.json;
        throw err;
      }
      return res.json;
    });
  }

  /* -------------------------------------------------------- device permit */

  function deviceIdFor(cfg) {
    if (cfg.deviceId && String(cfg.deviceId).length >= 8) return cfg.deviceId;
    var crypto = nodeRequire("crypto");
    var os = nodeRequire("os");
    var seed = (os ? os.hostname() : "") + ":" + homeDir() + ":" + Date.now();
    var id = crypto ? crypto.createHash("sha1").update(seed).digest("hex").slice(0, 32) : String(Date.now()) + Math.random().toString(16).slice(2);
    cfg.deviceId = id;
    return id;
  }

  /** First link only: a live GoTrue ticket mints the machine permit. */
  function ensureDevicePermit(cfg) {
    if (hasLiveLease(cfg)) return Promise.resolve(true);
    if (!cfg.accessToken || !tokenLive(cfg.accessToken)) return Promise.resolve(false);
    return DoodHttp.request(appUrl() + "/api/echo/device-lease", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.accessToken.trim() },
      body: JSON.stringify({ device_id: deviceIdFor(cfg), device_kind: "illustrator" }),
    })
      .then(function (res) {
        if (!res.ok || !res.json || !res.json.lease_token) return false;
        cfg.deviceLeaseToken = res.json.lease_token;
        cfg.deviceLeaseExpiresAt = res.json.expires_at || null;
        writeConfig(cfg);
        return true;
      })
      .catch(function () {
        return false;
      });
  }

  function signInHint() {
    return "Sign in: download Doud again from " + (appUrl() || "tryesi.com") + "/dood while signed in, run it once, then click Connect.";
  }

  function ensureEsiSession() {
    return readConfig().then(function (cfg) {
      if (!cfg) throw new Error("Doud is not set up on this PC yet. " + signInHint());
      esiConfig = cfg;
      return ensureDevicePermit(cfg).then(function () {
        return esiRequest("/api/ooo/session").then(function (res) {
          if (res.status === 401 || res.status === 403) {
            state.sessionReady = false;
            throw new Error("Parking permit expired or revoked. " + signInHint());
          }
          if (!res.ok) throw new Error("Esi session failed (" + res.status + "). Check your connection and try again.");
          var session = res.json || {};
          if (!session.ready) {
            var why = session.block_reason ? " (" + session.block_reason + ")" : "";
            throw new Error("Esi subscription not active" + why + " - see " + appUrl() + "/billing");
          }
          var endpoint = session.ooo_endpoint || cfg.ooo_endpoint;
          if (!endpoint) throw new Error("Doud cloud endpoint missing on Esi. Try again in a minute.");
          if (cfg.ooo_endpoint !== endpoint) {
            cfg.ooo_endpoint = endpoint;
            writeConfig(cfg);
          }
          if (!oooClient) oooClient = new CoreClient(endpoint);
          oooClient.setBaseAddress(endpoint);
          if (session.core_token) oooClient.setBearerToken(session.core_token);
          state.sessionReady = true;
          state.sessionUserId = session.user_id || null;
          state.actorHandle = session.actor_handle || state.actorHandle;
          state.linkedVaults = session.linked_vaults instanceof Array ? session.linked_vaults : [];
          if (state.projectId) applyLaneFromLinked(state.projectId, state.timelineId);
          else applyWriteLane(state.membershipRole, state.timelineId);
          renderIdentity();
          return session;
        });
      });
    });
  }

  /* ------------------------------------------------------------- Core API */

  function CoreClient(baseUrl) {
    this.baseUrl = String(baseUrl).replace(/\/+$/, "");
    this.bearerToken = null;
  }

  CoreClient.prototype.setBaseAddress = function (url) {
    this.baseUrl = String(url).replace(/\/+$/, "");
  };
  CoreClient.prototype.setBearerToken = function (token) {
    this.bearerToken = token;
  };
  CoreClient.prototype.request = function (path, init) {
    init = init || {};
    var headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (this.bearerToken) headers.Authorization = "Bearer " + this.bearerToken;
    var url = this.baseUrl + "/" + String(path).replace(/^\//, "");
    return DoodHttp.request(url, {
      method: init.method || "GET",
      headers: headers,
      body: init.body == null ? null : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
      timeoutMs: init.timeoutMs,
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error("OOO " + res.status + ": " + (res.text ? res.text.slice(0, 240) : ""));
        err.status = res.status;
        throw err;
      }
      return init.raw ? res : res.json;
    });
  };
  /**
   * Create a vault shell. With projectId, Core recreates the SAME id (Rhino parity):
   * used when Esi still links this vault but Core lost the shell (wipe, other Core).
   * Never mint a different id for a sheet that already has one.
   */
  CoreClient.prototype.createProject = function (name, projectId) {
    var body = { name: name };
    if (projectId) body.project_id = projectId;
    return this.request("v1/projects", { method: "POST", body: body });
  };
  CoreClient.prototype.getProject = function (projectId) {
    return this.request("v1/projects/" + projectId);
  };
  CoreClient.prototype.submitRecord = function (projectId, record) {
    return this.request("v1/projects/" + projectId + "/records", { method: "POST", body: record });
  };
  CoreClient.prototype.getHistory = function (projectId, timelineId) {
    var tl = timelineId || writeTimeline();
    return this.request("v1/projects/" + projectId + "/history?timeline=" + encodeURIComponent(tl));
  };
  CoreClient.prototype.getVaultHistory = function (projectId) {
    var self = this;
    return this.getProject(projectId)
      .then(function (project) {
        var timelines = (project && project.timelines) || [];
        if (!timelines.length) return self.getHistory(projectId);
        return Promise.all(
          timelines.map(function (t) {
            return self.getHistory(projectId, t.id).catch(function () {
              return { entries: [], timeline_head: null, timeline_id: t.id };
            });
          }),
        ).then(function (histories) {
          var entries = [];
          var writeHead = null;
          var writeTl = writeTimeline();
          histories.forEach(function (h, i) {
            var rows = (h && h.entries) || [];
            rows.forEach(function (e) {
              entries.push(e);
            });
            var id = timelines[i] && timelines[i].id;
            if (id === writeTl) writeHead = h.timeline_head;
          });
          entries.sort(function (a, b) {
            return String(a.timestamp || "").localeCompare(String(b.timestamp || ""));
          });
          return {
            entries: entries,
            timeline_head: writeHead || (histories[0] && histories[0].timeline_head) || null,
          };
        });
      })
      .catch(function () {
        return self.getHistory(projectId);
      });
  };
  CoreClient.prototype.resolveNode = function (projectId, nativeRef) {
    return this.request("v1/projects/" + projectId + "/nodes/resolve", { method: "POST", body: { native_ref: nativeRef, mint: true } });
  };
  CoreClient.prototype.pullConfiguration = function (projectId, at) {
    var params = new URLSearchParams({ at: at, target_tool: HOST_TOOL, timeline: writeTimeline() });
    return this.request("v1/projects/" + projectId + "/pull-configuration?" + params.toString());
  };
  CoreClient.prototype.poolPut = function (projectId, hashHex, bytesUtf8) {
    var b64 = utf8Base64(bytesUtf8);
    return this.request("v1/projects/" + projectId + "/pool/sha256/" + hashHex.slice(0, 2) + "/" + hashHex.slice(2), {
      method: "POST",
      body: { content_hash: "sha256:" + hashHex, bytes_base64: b64 },
    });
  };
  CoreClient.prototype.poolGet = function (projectId, hashHex) {
    return this.request("v1/projects/" + projectId + "/pool/sha256/" + hashHex.slice(0, 2) + "/" + hashHex.slice(2), { raw: true }).then(function (res) {
      return res.text;
    });
  };

  function nativeRef(key) {
    return HOST_TOOL + ":" + key;
  }

  /** Resolve Core node ids for keys with bounded concurrency (500 items must not be 500 serial RTTs). */
  function resolveNodes(keys) {
    var pending = keys.filter(function (k) {
      return !nodeByKey[k];
    });
    if (!pending.length) return Promise.resolve();
    var idx = 0;
    var errors = 0;
    function worker() {
      if (idx >= pending.length) return Promise.resolve();
      var key = pending[idx++];
      return oooClient
        .resolveNode(state.projectId, nativeRef(key))
        .then(function (r) {
          if (r && r.node_id) nodeByKey[key] = r.node_id;
        })
        .catch(function () {
          errors++;
        })
        .then(worker);
    }
    var workers = [];
    for (var i = 0; i < Math.min(6, pending.length); i++) workers.push(worker());
    return Promise.all(workers).then(function () {
      if (errors && errors === pending.length) throw new Error("Could not resolve objects with Doud cloud.");
    });
  }

  /* ------------------------------------------------------------- journal */

  function journal() {
    return window.OooCaptureJournal || null;
  }

  function submitOrQueue(record) {
    var j = journal();
    if (!j) {
      return oooClient.submitRecord(state.projectId, record).then(function (submitted) {
        return { queued: false, record_id: (submitted && submitted.record_id) || record.id, timeline_head: (submitted && (submitted.timeline_head || submitted.record_id)) || record.id };
      });
    }
    return j.submitOrQueue(oooClient, state.projectId, record, truth.timelineHead);
  }

  function flushJournal(reason) {
    var j = journal();
    if (!j || !oooClient || !state.projectId) return Promise.resolve({ flushed: 0, failures: 0 });
    return j.flush(oooClient, state.projectId).then(function (result) {
      if (result.flushed > 0) setStatus("Synced " + result.flushed + " queued edit" + (result.flushed === 1 ? "" : "s") + " (" + (reason || "sync") + ")");
      return result;
    });
  }

  /* ------------------------------------------------------ geometry pool */

  function geomDir() {
    var path = nodeRequire("path");
    return path && homeDir() ? path.join(homeDir(), ".esi", "dood-illustrator", "geom") : null;
  }

  function legacyGeomDir() {
    var path = nodeRequire("path");
    return path && homeDir() ? path.join(homeDir(), ".esi", "echo-illustrator", "geom") : null;
  }

  function geomLocalPath(hashHex) {
    var path = nodeRequire("path");
    var dir = geomDir();
    return dir ? path.join(dir, "pool", hashHex.slice(0, 2), hashHex.slice(2) + ".json") : null;
  }

  /** Serialize one item's exact shape + style; returns { text, hashHex, ref } or null. */
  function geometryBlobFor(row) {
    if (!row || !row.geometry) return null;
    var payload = { v: 1, kind: row.kind, closedPaths: row.geometry, style: row.style || null };
    if (row.name) payload.name = row.name;
    var text = JSON.stringify(payload);
    var hashHex = sha256Hex(text);
    if (!hashHex) return null;
    var c = row.center || [0, 0];
    var s = row.size || [0, 0];
    var ref = {
      content_hash: "sha256:" + hashHex,
      format: row.kind === "CompoundPathItem" ? "ooo-profile-v1" : "ooo-curve-v1",
      byte_length: utf8Length(text),
      bounds: { min: [c[0] - s[0] / 2, c[1] - s[1] / 2, 0], max: [c[0] + s[0] / 2, c[1] + s[1] / 2, 0] },
      precision: 0.001,
    };
    return { text: text, hashHex: hashHex, ref: ref };
  }

  function geomStoreLocal(hashHex, text) {
    try {
      var fs = nodeRequire("fs");
      var path = nodeRequire("path");
      var p = geomLocalPath(hashHex);
      if (!fs || !p) return;
      fs.mkdirSync(path.dirname(p), { recursive: true });
      if (!fs.existsSync(p)) fs.writeFileSync(p, text, "utf8");
      geomCache[hashHex] = JSON.parse(text);
    } catch (e) {}
  }

  function geomLoad(hashHex) {
    if (geomCache[hashHex]) return Promise.resolve(geomCache[hashHex]);
    try {
      var fs = nodeRequire("fs");
      var p = geomLocalPath(hashHex);
      if (fs && p && fs.existsSync(p)) {
        var parsed = JSON.parse(fs.readFileSync(p, "utf8"));
        geomCache[hashHex] = parsed;
        return Promise.resolve(parsed);
      }
    } catch (e) {}
    if (!oooClient || !state.projectId) return Promise.resolve(null);
    return oooClient
      .poolGet(state.projectId, hashHex)
      .then(function (text) {
        var parsed = DoodHttp.parseJsonSafe(text);
        if (parsed) geomStoreLocal(hashHex, text);
        return parsed;
      })
      .catch(function () {
        return null;
      });
  }

  /** Upload blobs after the record is accepted; never blocks the modeling loop. */
  function geomUploadLater(blobs) {
    if (!blobs.length || !oooClient) return;
    var i = 0;
    function next() {
      if (i >= blobs.length || !oooClient || !state.projectId) return;
      var b = blobs[i++];
      oooClient
        .poolPut(state.projectId, b.hashHex, b.text)
        .catch(function () {})
        .then(function () {
          setTimeout(next, 0);
        });
    }
    next();
  }

  /** Legacy per-record snapshot (Dood 1.x): { key|uuid: geometryLegacy } */
  function legacySnapshot(recordId) {
    try {
      var fs = nodeRequire("fs");
      var path = nodeRequire("path");
      var dir = legacyGeomDir();
      if (!fs || !dir) return null;
      var safeP = String(state.projectId).replace(/[^a-zA-Z0-9._-]/g, "_");
      var safeR = String(recordId).replace(/[^a-zA-Z0-9._-]/g, "_");
      var p = path.join(dir, safeP, safeR + ".json");
      if (!fs.existsSync(p)) return null;
      return JSON.parse(fs.readFileSync(p, "utf8"));
    } catch (e) {
      return null;
    }
  }

  function legacyGeometryToNew(legacy) {
    if (!legacy || !legacy.points) return null;
    return [
      {
        closed: Boolean(legacy.closed),
        points: legacy.points.map(function (p) {
          return { a: p.anchor, l: p.leftDirection, r: p.rightDirection, t: /SMOOTH/.test(String(p.pointType)) ? "S" : "C" };
        }),
      },
    ];
  }

  /* ------------------------------------------------------- Esi mirroring */

  function currentSheetKey() {
    var name = state.connectedDocumentName || state.pendingDocName || "";
    return window.DoudVaultSheet ? DoudVaultSheet.sheetKeyFromName(name) : "";
  }

  function momentMirrorFields(extra) {
    var sheet = currentSheetKey();
    var row = extra || {};
    row.host_tool = HOST_TOOL;
    if (sheet) {
      row.sheet_key = sheet;
      row.filename = sheet;
    }
    return row;
  }

  function queueMirror(record, classes, label) {
    if (!state.projectId) return;
    var sheet = currentSheetKey();
    mirrorQueue.events.push({
      client_event_id: record.id,
      event_kind: "action",
      event_name: "illustrator_action",
      change_unit_label: label || record.id,
      branch_name: branchName(),
      source_tool: HOST_TOOL,
      actor_type: "human",
      happened_at: record.timestamp,
      payload: {
        actor_label: actorName(),
        record_id: record.id,
        timeline_id: writeTimeline(),
        host_tool: HOST_TOOL,
        branch_kind: branchKind(),
        change_classes: (classes && classes.change_classes) || [],
        channels: (classes && classes.channels) || [],
        sheet_key: sheet || null,
        filename: sheet || null,
      },
    });
    mirrorQueue.moments.push(
      momentMirrorFields({
        record_id: record.id,
        timeline_id: writeTimeline(),
        label: label || record.id,
        actor: actorName(),
        command: (classes && classes.change_classes && classes.change_classes[0]) || "Edit",
        branch_label: null,
        recorded_at: record.timestamp,
      }),
    );
    scheduleMirrorFlush(mirrorQueue.events.length >= MIRROR_BATCH_MAX ? 0 : MIRROR_FLUSH_MS);
  }

  function scheduleMirrorFlush(delayMs) {
    if (mirrorTimer) {
      if (delayMs !== 0) return;
      clearTimeout(mirrorTimer);
    }
    mirrorTimer = setTimeout(function () {
      mirrorTimer = null;
      flushMirror();
    }, delayMs);
  }

  function requeueMirror(events, moments) {
    if (events && events.length) mirrorQueue.events = events.concat(mirrorQueue.events);
    if (moments && moments.length) mirrorQueue.moments = moments.concat(mirrorQueue.moments);
  }

  function flushMirror() {
    if (mirrorFlushing) return mirrorFlushing;
    if (!esiConfig || !state.projectId) return Promise.resolve();
    var events = mirrorQueue.events.splice(0, MIRROR_BATCH_MAX);
    var moments = mirrorQueue.moments.splice(0, MIRROR_BATCH_MAX);
    if (!events.length && !moments.length) return Promise.resolve();
    var held = false;
    function hold(ev, mo) {
      requeueMirror(ev, mo);
      held = true;
    }
    mirrorFlushing = grantVault(state.projectId)
      .then(function () {
        if (!state.esiProjectId) {
          hold(events, moments);
          setStatus("Moments are saved on this machine. Esi has not linked the vault yet.", "warn");
          return;
        }
        return registerSheet(state.esiProjectId, currentSheetKey()).then(function () {
          // Events first so the sheet name is on the chronicle row before the moment mirror.
          var postedEvents = events.length
            ? esiRequest("/api/projects/" + state.esiProjectId + "/ooo/events", {
                method: "POST",
                body: { ensure_genesis: true, vault_id: state.projectId, project_title: state.vaultTitle || undefined, events: events },
              })
            : Promise.resolve({ ok: true });
          return postedEvents.then(function (res) {
            if (events.length && (!res || !res.ok)) {
              hold(events, moments);
              setStatus("Esi did not take these moments. Use Retry sync.", "warn");
              return;
            }
            if (!moments.length) return;
            return esiRequest("/api/ooo/chronicle/moments", { method: "POST", body: { vault_id: state.projectId, moments: moments } }).then(function (momentRes) {
              if (momentRes && momentRes.ok) return;
              if (momentRes && momentRes.status === 400) {
                var chain = Promise.resolve(true);
                moments.forEach(function (m) {
                  chain = chain.then(function (ok) {
                    if (!ok) return false;
                    return esiRequest("/api/ooo/chronicle/moments", { method: "POST", body: Object.assign({ vault_id: state.projectId }, m) }).then(function (one) {
                      return Boolean(one && one.ok);
                    });
                  });
                });
                return chain.then(function (ok) {
                  if (!ok) {
                    hold([], moments);
                    setStatus("Esi did not take these moments. Use Retry sync.", "warn");
                  }
                });
              }
              hold([], moments);
              setStatus("Esi did not take these moments. Use Retry sync.", "warn");
            });
          });
        });
      })
      .catch(function () {
        hold(events, moments);
        setStatus("Esi did not take these moments. Use Retry sync.", "warn");
      })
      .then(function () {
        mirrorFlushing = null;
        if (!held && (mirrorQueue.events.length || mirrorQueue.moments.length)) scheduleMirrorFlush(250);
      });
    return mirrorFlushing;
  }

  function captureStill(recordId, label, role) {
    if (!esiConfig || !state.esiProjectId) return Promise.resolve();
    return evalHostJson("doodCaptureChroniclePng")
      .then(function (shot) {
        var fs = nodeRequire("fs");
        if (!fs || !shot.path) throw new Error("Capture unavailable");
        var bytes = fs.readFileSync(shot.path);
        try {
          fs.unlinkSync(shot.path);
        } catch (e) {}
        return esiRequest("/api/projects/" + state.esiProjectId + "/ooo/viewport", {
          method: "POST",
          body: { client_event_id: recordId, label: label, role: role || "witness", preview_base64: bytes.toString("base64") },
          timeoutMs: 60000,
        });
      })
      .catch(function () {
        return null;
      });
  }

  /**
   * Back the saved .ai up on Esi at Seal (Rhino tip CAD parity):
   * presign by sha256 -> PUT once per content hash -> complete -> tip-cad link on the vault.
   * Runs after the Seal is already recorded; never touches the drawing; skipped for unsaved sheets.
   */
  var lastTipAiSha256 = null;
  function backupTipAi(recordId, sealName) {
    if (!esiConfig || !state.esiProjectId || !state.connectedDocumentPath) return Promise.resolve(null);
    var fs = nodeRequire("fs");
    var crypto = nodeRequire("crypto");
    if (!fs || !crypto) return Promise.resolve(null);
    var bytes;
    try {
      bytes = fs.readFileSync(state.connectedDocumentPath);
    } catch (e) {
      return Promise.resolve(null);
    }
    if (!bytes || !bytes.length) return Promise.resolve(null);
    var sha = crypto.createHash("sha256").update(bytes).digest("hex");
    var filename = state.connectedDocumentName || String(state.connectedDocumentPath).split(/[\\/]/).pop() || "sheet.ai";
    var esiId = encodeURIComponent(state.esiProjectId);
    var meta = { project_id: state.esiProjectId, hash_algo: "sha256", blob_hash: sha, byte_size: bytes.length, mime_type: "application/octet-stream" };
    var linkTip = function () {
      lastTipAiSha256 = sha;
      return esiJson("/api/projects/" + esiId + "/ooo/tip-cad", {
        method: "POST",
        body: { sha256: sha, byte_size: bytes.length, filename: filename, commit_message: sealName || null, record_id: recordId || null },
      });
    };
    // Same bytes already backed up this session: only refresh the tip link.
    if (lastTipAiSha256 === sha) return linkTip().catch(function () { return null; });
    return esiJson("/api/cas/presign", { method: "POST", body: meta })
      .then(function (presign) {
        if (!presign) throw new Error("presign empty");
        if (presign.exists) return null;
        if (!presign.signedUrl) throw new Error("presign missing signedUrl");
        // S3 presigned PUT: signature in the query, no Authorization. Legacy Storage API: bearer token.
        var s3 = /amazonaws\.com/i.test(presign.signedUrl) || /X-Amz-Signature=/i.test(presign.signedUrl);
        var headers = { "Content-Type": "application/octet-stream" };
        if (!s3 && presign.token) headers.Authorization = "Bearer " + presign.token;
        return DoodHttp.request(presign.signedUrl, { method: "PUT", headers: headers, body: bytes, timeoutMs: 600000 }).then(function (res) {
          if (!res.ok) throw new Error("tip .ai PUT failed (" + res.status + ")");
          return esiJson("/api/cas/complete", { method: "POST", body: Object.assign({ filename: filename }, meta) });
        });
      })
      .then(linkTip)
      .catch(function (err) {
        // Backup is best effort. The Seal already stands; the next Seal retries.
        if (window.console && console.warn) console.warn("Dood tip .ai backup skipped: " + (err && err.message ? err.message : err));
        return null;
      });
  }

  function postSeal(entry) {
    if (!esiConfig || !entry) return Promise.resolve(null);
    var span = momentsInSpan(entry.record_id);
    var sheet = currentSheetKey() || entry.sheet_id;
    return esiJson("/api/ooo/seals", {
      method: "POST",
      body: {
        vault_id: entry.project_id,
        tip_record_id: entry.record_id,
        timeline_id: entry.timeline_id || writeTimeline(),
        sheet_id: sheet,
        sheet_path: entry.sheet_path,
        name: entry.name,
        kind: "manual",
        promise: "named_tip",
        span_from_record_id: entry.span_from_record_id || (span.length > 1 ? span[0].record_id : null),
        note: entry.name,
        actor: actorName(),
        pin_status: "esi_only",
      },
    })
      .then(function (res) {
        if (res && res.seal && res.seal.id && window.DoodSeals) {
          DoodSeals.upsert(Object.assign({}, entry, { esi_seal_id: res.seal.id }));
        }
        return res;
      })
      .catch(function (err) {
        setStatus("Seal is on this machine. Esi did not take it yet. Use Retry sync.", "warn");
        if (window.console && console.warn) console.warn(err && err.message ? err.message : err);
        return null;
      });
  }

  function pullRemoteSeals() {
    if (!esiConfig || !state.projectId) return Promise.resolve();
    return esiJson("/api/ooo/seals?vault_id=" + encodeURIComponent(state.projectId))
      .then(function (res) {
        if (res && res.seals instanceof Array && window.DoodSeals) {
          state.seals = DoodSeals.mergeRemote(state.projectId, res.seals);
        }
      })
      .catch(function () {});
  }

  function linkVault(vaultId, title) {
    if (!esiConfig) return Promise.resolve(null);
    return esiJson("/api/ooo/projects/link", {
      method: "POST",
      body: { vault_id: vaultId, title: title, device_id: esiConfig.deviceId || undefined },
    })
      .then(function (link) {
        // Rhino parity: the link mints a Core bearer that already grants this vault.
        // Apply it before genesis so a brand-new vault is not 403 on hosted Core v2.
        if (link && link.core_token && oooClient) oooClient.setBearerToken(link.core_token);
        return link;
      })
      .catch(function (err) {
        var msg = err && err.message ? err.message : String(err);
        if (window.DoudCollabBranch && DoudCollabBranch.isForeignVaultFailure(msg)) {
          throw new Error(
            "You no longer have access to this vault. The local file is unchanged. Connect will not create a new vault.",
          );
        }
        return null;
      });
  }

  /** Register this sheet filename under the Esi vault so Time Machine lists it. */
  function registerSheet(esiProjectId, sheetKey) {
    if (!esiConfig || !esiProjectId || !sheetKey || String(sheetKey).indexOf("unsaved:") === 0) {
      return Promise.resolve(false);
    }
    return esiJson("/api/projects/" + encodeURIComponent(esiProjectId) + "/sheets", {
      method: "POST",
      body: { sheet_key: sheetKey },
    })
      .then(function () {
        return true;
      })
      .catch(function () {
        throw new Error(
          "This vault is not on your account yet. Sign in at /dood, then Connect again.",
        );
      });
  }

  /**
   * Link the vault on Esi and take the reminted Core token that carries the
   * owner grant. Falls back to a fresh /api/ooo/session mint. Throws when the
   * vault cannot be granted so Connect fails loudly instead of 403 later.
   */
  function grantVault(projectId) {
    var title = state.vaultTitle || state.connectedDocumentName || DoodSeals.defaultVaultName();
    return linkVault(projectId, title).then(function (link) {
      if (link) {
        state.esiProjectId = link.esi_project_id || esiProjectIdFromUrl(link.esi_project_url) || state.esiProjectId;
        state.esiProjectUrl = link.esi_project_url || state.esiProjectUrl;
        if (link.title) state.vaultTitle = link.title;
        applyWriteLane(link.membership_role, state.timelineId);
        if (link.core_token) {
          oooClient.setBearerToken(link.core_token);
          return true;
        }
      }
      return esiRequest("/api/ooo/session").then(function (res) {
        if (res.ok && res.json && res.json.core_token) {
          oooClient.setBearerToken(res.json.core_token);
          return true;
        }
        if (!link) throw new Error("Esi could not link this vault. Check your plan at " + appUrl() + "/account/plan and try Connect again.");
        return false;
      });
    });
  }

  function renameVault(title) {
    if (!state.esiProjectId) return Promise.reject(new Error("Not linked yet."));
    return esiJson("/api/projects/" + state.esiProjectId, { method: "PATCH", body: { title: title } }).then(function () {
      state.vaultTitle = title;
      renderHeader();
    });
  }

  function esiProjectIdFromUrl(url) {
    if (!url) return null;
    var trimmed = String(url).replace(/\/+$/, "");
    var slash = trimmed.lastIndexOf("/");
    return slash < 0 || slash >= trimmed.length - 1 ? null : trimmed.slice(slash + 1);
  }

  /* ------------------------------------------------------------ anchors */

  function normalizeDocPath(p) {
    return p ? String(p).replace(/\\/g, "/").toLowerCase() : "";
  }

  function normalizeDocumentKey(key) {
    if (!key) return "";
    if (String(key).indexOf("unsaved:") === 0) return String(key);
    return normalizeDocPath(key);
  }

  function documentKeyFromDoc(doc) {
    if (!doc) return "";
    if (doc.key) return normalizeDocumentKey(doc.key);
    if (doc.path) return normalizeDocumentKey(doc.path);
    if (doc.instance_id) return "unsaved:" + (doc.name || "document") + ":" + doc.instance_id;
    return "";
  }

  function anchorDir() {
    var path = nodeRequire("path");
    return path && homeDir() ? path.join(homeDir(), ".esi", "dood-illustrator", "anchors") : null;
  }

  function legacyAnchorDir() {
    var path = nodeRequire("path");
    return path && homeDir() ? path.join(homeDir(), ".esi", "echo-illustrator", "anchors") : null;
  }

  function anchorFileName(key) {
    var crypto = nodeRequire("crypto");
    var normalized = normalizeDocumentKey(key);
    if (normalized.indexOf("unsaved:") === 0) return normalized.replace(/[^a-zA-Z0-9._-]/g, "_") + ".json";
    return "file-" + crypto.createHash("sha1").update(normalized).digest("hex").slice(0, 20) + ".json";
  }

  function readLocalAnchor(key) {
    var path = nodeRequire("path");
    if (!path) return null;
    var name = anchorFileName(key);
    var dirs = [anchorDir(), legacyAnchorDir()];
    for (var i = 0; i < dirs.length; i++) {
      if (!dirs[i]) continue;
      var a = readJsonFile(path.join(dirs[i], name));
      if (a && a.vault_id) return a;
    }
    return null;
  }

  function writeLocalAnchor(key, anchor) {
    var path = nodeRequire("path");
    var dir = anchorDir();
    if (!path || !dir) return;
    writeJsonAtomic(path.join(dir, anchorFileName(key)), anchor);
  }

  function clearLocalAnchor(key) {
    try {
      var fs = nodeRequire("fs");
      var path = nodeRequire("path");
      [anchorDir(), legacyAnchorDir()].forEach(function (dir) {
        if (!dir) return;
        var p = path.join(dir, anchorFileName(key));
        if (fs.existsSync(p)) fs.unlinkSync(p);
      });
    } catch (e) {}
  }

  function readAnchorForDocument(doc) {
    var key = documentKeyFromDoc(doc);
    if (!key) return Promise.resolve(null);
    var local = readLocalAnchor(key);
    if (local) return Promise.resolve(local);
    if (!doc.path) return Promise.resolve(null);
    return evalHost("doodReadAnchor", doc.path).then(function (json) {
      var a = DoodHttp.parseJsonSafe(json);
      return a && a.vault_id ? a : null;
    });
  }

  function writeAnchorForDocument(doc, anchor) {
    var key = documentKeyFromDoc(doc);
    anchor.document_key = key;
    anchor.host_name = doc.name || "document";
    anchor.host_path = doc.path || null;
    anchor.unsaved = !doc.path;
    writeLocalAnchor(key, anchor);
    var stamp = Promise.resolve({ ok: true });
    if (anchor.vault_id) {
      stamp = evalHostJson("doodStampEmbeddedVault", [anchor.vault_id]).catch(function () {
        return { ok: false };
      });
    }
    if (!doc.path) return stamp;
    return stamp.then(function () {
      return evalHostJson("doodWriteAnchor", [doc.path, JSON.stringify(anchor, null, 2)]).catch(function () {
        return { ok: false };
      });
    });
  }

  function currentAnchor() {
    return {
      vault_id: state.projectId,
      ooo_endpoint: oooClient ? oooClient.baseUrl : null,
      protocol: PROTOCOL,
      engine_profile_id: ENGINE_PROFILE,
      esi_project_id: state.esiProjectId,
      esi_project_url: state.esiProjectUrl,
      vault_title: state.vaultTitle,
      host_path: state.connectedDocumentPath,
      host_name: state.connectedDocumentName,
      document_key: state.connectedDocumentKey,
      unsaved: !state.connectedDocumentPath,
      last_synced_record_id: truth.timelineHead,
      timeline_id: writeTimeline(),
      membership_role: state.membershipRole,
      working_branch: branchName(),
      actor_handle: actorName(),
      sheet_key: currentSheetKey() || null,
      panel_version: PANEL_VERSION,
    };
  }

  /* ---------------------------------------------------------- connection */

  function resetConnection() {
    stopCapture();
    if (truth.stage.up) evalHost("doodStageClear", [JSON.stringify({ hiddenKeys: truth.stage.hiddenKeys, all: !truth.stage.hiddenKeys.length })]).catch(function () {});
    truth = DoodCanvasTruth.create();
    state.projectId = null;
    state.esiProjectId = null;
    state.esiProjectUrl = null;
    state.vaultTitle = null;
    state.genesisRecordId = null;
    state.connectedDocumentKey = null;
    state.connectedDocumentPath = null;
    state.connectedDocumentName = null;
    state.vaultSheets = [];
    state.historyEntries = [];
    state.seals = [];
    state.listView = "seals";
    state.drillTipId = null;
    state.selectedRecordId = null;
    state.landedLabel = null;
    state.lastDiff = null;
    state.membershipRole = null;
    state.timelineId = TIMELINE_ID;
    state.workingBranch = "main";
    state.readOnly = false;
    canvas = {};
    tipState = {};
    nodeByKey = {};
    pullCache = {};
    pullCacheOrder = [];
    renderAll();
  }

  function historyIsGenesisOnly(history) {
    if (!history || !history.entries || history.entries.length === 0) return true;
    if (history.entries.length === 1) return (history.entries[0].label || "").toLowerCase().indexOf("genesis") >= 0;
    return false;
  }

  function bootstrapRecord(projectId, recordId) {
    return {
      id: recordId,
      project_id: projectId,
      timeline_id: writeTimeline(),
      predecessors: [recordId],
      timestamp: isoNow(),
      transaction: { kind: "atomic", label: "Project genesis" },
      provenance: { actor: actorName(), tool: HOST_TOOL },
      status: "confirmed",
    };
  }

  function isStaleVaultError(err) {
    var msg = err && err.message ? err.message : String(err);
    return err && (err.status === 404 || /project not found/i.test(msg));
  }

  function connectDocument(options) {
    options = options || {};
    if (state.connecting) return Promise.resolve(state.projectId);
    state.connecting = true;
    setDot("busy");
    setStatus("Connecting to Esi…");
    var doc;
    var session = null;
    // Identity source for this Connect (Rhino parity): anchor | pick | fresh.
    // anchor and pick may recreate the same Core shell; fresh never reuses an id.
    var identity = "fresh";
    var pickedNewSheet = false;
    return ensureEsiSession()
      .then(function (s) {
        session = s || {};
        return evalHostJson("doodGetDocInfo");
      })
      .then(function (info) {
        doc = info;
        if (!doc.path && !doc.instance_id) {
          return evalHostJson("doodBindDocInstance").then(function (bound) {
            doc.instance_id = bound.instance_id;
            doc.key = bound.key;
          });
        }
      })
      .then(function () {
        return readAnchorForDocument(doc);
      })
      .then(function (anchor) {
        if (!anchor && doc.vault_id) {
          anchor = { vault_id: doc.vault_id };
        }
        state.connectedDocumentPath = doc.path || null;
        state.connectedDocumentName = doc.name || "";
        state.pendingDocName = doc.name || "";
        state.connectedDocumentKey = documentKeyFromDoc(doc);
        if (session.linked_vaults instanceof Array) state.linkedVaults = session.linked_vaults;
        if (anchor) {
          state.esiProjectId = anchor.esi_project_id || esiProjectIdFromUrl(anchor.esi_project_url) || null;
          state.esiProjectUrl = anchor.esi_project_url || null;
          state.vaultTitle = anchor.vault_title || null;
          if (anchor.timeline_id) state.timelineId = anchor.timeline_id;
          if (anchor.working_branch) state.workingBranch = anchor.working_branch;
          if (anchor.actor_handle) state.actorHandle = anchor.actor_handle;
          if (anchor.membership_role) state.membershipRole = anchor.membership_role;
        }
        // Auto-open only rejoins a sheet that is already initialized.
        if (options.requireAnchor) {
          if (anchor && anchor.vault_id) {
            identity = "anchor";
            return anchor.vault_id;
          }
          throw new Error("__no_anchor__");
        }
        var selectedKey = options.forceNew
          ? DoudVaultSheet.NEW_VAULT
          : options.vaultId || readVaultSelect();
        var choice = DoudVaultSheet.resolveVaultChoice({
          anchorVaultId: anchor && anchor.vault_id,
          selectedKey: selectedKey,
          linked: state.linkedVaults,
          requireChoice: true,
        });
        if (choice.mode === "need_pick") throw new Error("__need_pick__");
        if (choice.mode === "anchor") {
          identity = "anchor";
          return choice.vaultId;
        }
        if (choice.mode === "pick") {
          identity = "pick";
          pickedNewSheet = !anchor || anchor.vault_id !== choice.vaultId;
          state.vaultTitle = options.vaultTitle || choice.title || state.vaultTitle;
          state.esiProjectId = choice.esi_project_id || esiProjectIdFromUrl(choice.esi_project_url) || (pickedNewSheet ? null : state.esiProjectId);
          state.esiProjectUrl = choice.esi_project_url || (pickedNewSheet ? null : state.esiProjectUrl);
          applyWriteLane(choice.membership_role, choice.timeline_id || state.timelineId);
          return choice.vaultId;
        }
        var defaultTitle = DoodSeals.defaultVaultName();
        state.vaultTitle = defaultTitle;
        state.esiProjectId = null;
        state.esiProjectUrl = null;
        return oooClient.createProject(defaultTitle).then(function (created) {
          return created.project_id;
        });
      })
      .then(function (projectId) {
        state.projectId = projectId;
        // Hosted Core tokens only allow tl_main writes for vaults in the user's grants.
        // Link + remint BEFORE history / genesis (Rhino order) so a brand-new vault is not 403 Forbidden.
        return grantVault(projectId).then(function () {
          return projectId;
        });
      })
      .then(function (projectId) {
        setStatus("Reading history…");
        return oooClient.getVaultHistory(projectId).catch(function (err) {
          if (!isStaleVaultError(err)) throw err;
          // Core lost the shell. If Esi still links this vault (anchor) or the person picked it,
          // recreate the SAME id so History can sync again. Only a sheet with no Esi link
          // starts a fresh vault. This is what stops "connected from scratch again".
          var canRecreateSameId = identity === "pick" || (identity === "anchor" && Boolean(state.esiProjectId));
          if (canRecreateSameId) {
            setStatus("Vault shell missing on Doud cloud. Rejoining the same vault…");
            return oooClient.createProject(state.vaultTitle || "illustrator-session", projectId).then(function (created) {
              if (created && created.project_id && created.project_id !== projectId) {
                throw new Error("Doud cloud returned a different vault id. Stopping so History identity stays intact.");
              }
              return { entries: [], timeline_head: null };
            });
          }
          clearLocalAnchor(state.connectedDocumentKey);
          if (doc.path) evalHost("doodDeleteAnchor", doc.path).catch(function () {});
          var title = DoodSeals.defaultVaultName();
          state.vaultTitle = title;
          state.esiProjectId = null;
          state.esiProjectUrl = null;
          return oooClient.createProject(title).then(function (created) {
            state.projectId = created.project_id;
            return grantVault(created.project_id).then(function () {
              return { entries: [], timeline_head: null };
            });
          });
        });
      })
      .then(function (history) {
        var head = history.timeline_head || (history.entries && history.entries.length ? history.entries[history.entries.length - 1].record_id : null);
        state.historyEntries = history.entries || [];
        if (head) {
          truth.timelineHead = head;
          truth.workingRecordId = null;
          state.genesisRecordId = state.historyEntries.length ? state.historyEntries[0].record_id : head;
          return { genesisOnly: historyIsGenesisOnly(history) };
        }
        var genesisId = mintRecordId();
        return submitOrQueue(bootstrapRecord(state.projectId, genesisId)).then(function (submitted) {
          truth.timelineHead = submitted.timeline_head || genesisId;
          truth.workingRecordId = null;
          state.genesisRecordId = genesisId;
          return { genesisOnly: true };
        });
      })
      .then(function (ctx) {
        setStatus("Reading artwork…");
        // A panel reload (or crash) while a past moment was on stage leaves preview
        // duplicates showing and Working hidden. Connect must return the canvas to
        // Working before it reads it, or the panel would claim Working while the
        // artboard still shows the past (same lock as Rhino EchoHistory.Clear).
        return clearLeftoverStage().then(function () {
          return ctx;
        });
      })
      .then(function (ctx) {
        return scanCanvas().then(function (rows) {
          canvas = rowsToMap(rows);
          return resolveNodes(Object.keys(canvas)).then(function () {
            tipState = DoodDiff.cloneMap(canvas);
            // New sheet under a picked vault: this artwork is its first moment (Rhino NewSheet),
            // not a diff against another sheet's tip.
            if ((ctx.genesisOnly || pickedNewSheet) && rows.length) return submitInitialSnapshot(rows);
            if (!ctx.genesisOnly && rows.length) return reconcileOpenDocument();
          });
        });
      })
      .then(function () {
        if (!doc.path) {
          setStatus("Save the file so this sheet can live on the vault.");
        }
        // Always register the sheet filename, including a reconnect, so Esi lists it.
        return registerSheet(state.esiProjectId, currentSheetKey()).then(function () {
          return refreshVaultSheets();
        }).then(function () {
          return writeAnchorForDocument(doc, currentAnchor());
        });
      })
      .then(function () {
        if (!state.readOnly) startCapture();
        else setStatus("View only. History is here. Your role cannot add moments or Seals.");
        return flushJournal("connect");
      })
      .then(function () {
        return refreshHistory(true);
      })
      .then(function () {
        state.connecting = false;
        setDot("on");
        statusConnected();
        return state.projectId;
      })
      .catch(function (err) {
        state.connecting = false;
        if (err && err.message === "__no_anchor__") {
          state.connectedDocumentKey = null;
          state.projectId = null;
          setDot("off");
          setStatus("Ready. Click Connect to start a vault for " + (doc && doc.name ? doc.name : "this document") + ".");
          renderAll();
          return null;
        }
        if (err && err.message === "__need_pick__") {
          state.connectedDocumentKey = null;
          state.projectId = null;
          setDot("off");
          setStatus("Pick a vault for " + (currentSheetKey() || "this sheet") + ", or choose New vault, then Connect.");
          renderAll();
          return null;
        }
        if (err && err.message === "__cancelled__") {
          state.connectedDocumentKey = null;
          state.projectId = null;
          state.vaultTitle = null;
          state.esiProjectId = null;
          state.esiProjectUrl = null;
          setDot("off");
          setStatus("Connect cancelled. Nothing changed.");
          renderAll();
          return null;
        }
        state.lastError = err && err.message ? err.message : String(err);
        resetConnection();
        setDot("off");
        setStatus(state.lastError, "error");
        throw err;
      });
  }

  /** Document opened with an anchor: what changed since the last synced tip becomes one moment. */
  function reconcileOpenDocument() {
    return pullFor(truth.timelineHead)
      .then(function (pull) {
        var expected = expectedMapFromPull(pull);
        if (!expected) return;
        var d = DoodDiff.diff(expected, canvas);
        if (DoodDiff.isEmpty(d)) return;
        tipState = expected;
        return recordDiff(d, "Reopened: " + DoodDiff.buildLabel(d).toLowerCase(), canvas);
      })
      .catch(function () {});
  }

  function submitInitialSnapshot(rows) {
    if (!rows.length) return Promise.resolve();
    var d = { creates: rows.slice(), removed: [], changes: [] };
    return recordDiff(d, rows.length === 1 ? DoodDiff.buildLabel(d) : "Open: " + rows.length + " objects", canvas);
  }

  function disconnectForDocumentChange(message) {
    resetConnection();
    setDot("off");
    setStatus(message);
  }

  /* ------------------------------------------------------------- capture */

  function scanCanvas() {
    return evalHostJson("doodScan").then(function (res) {
      if (res instanceof Array) return res;
      if (res && res.ms > 250) state.pollMs = Math.min(POLL_MAX_MS, Math.max(state.pollMs, res.ms * 4));
      else if (res && res.ms < 80) state.pollMs = Math.max(POLL_MIN_MS, Math.round(state.pollMs * 0.8));
      if (res && res.stage) state._hostStage = res.stage;
      return res && res.rows ? res.rows : [];
    });
  }

  function rowsToMap(rows) {
    var map = {};
    rows.forEach(function (r) {
      var e = Object.assign({}, r);
      e.oooMatrix = poseMatrix(r);
      map[r.key] = e;
    });
    return map;
  }

  function startCapture() {
    if (state.readOnly) return;
    stopCapture();
    function tick() {
      captureTimer = null;
      pollOnce()
        .catch(function (err) {
          if (err && err.hostCode === "no_doc") return;
          setStatus("Capture: " + (err && err.message ? err.message : String(err)), "warn");
        })
        .then(function () {
          if (state.projectId) captureTimer = setTimeout(tick, state.pollMs);
        });
    }
    captureTimer = setTimeout(tick, state.pollMs);
  }

  function stopCapture() {
    if (captureTimer) clearTimeout(captureTimer);
    captureTimer = null;
  }

  function verifyActiveDocument() {
    return evalHostJson("doodGetDocInfo").then(function (doc) {
      var current = documentKeyFromDoc(doc);
      if (state.connectedDocumentKey && state.connectedDocumentKey.indexOf("unsaved:") === 0 && doc.path) {
        // Unsaved doc was saved: migrate the anchor to the file path.
        state.connectedDocumentKey = current;
        state.connectedDocumentPath = doc.path;
        state.connectedDocumentName = doc.name;
        state.pendingDocName = doc.name;
        writeAnchorForDocument(doc, currentAnchor()).catch(function () {});
        registerSheet(state.esiProjectId, currentSheetKey()).then(function () {
          renderIdentity();
        });
        return doc;
      }
      if (state.connectedDocumentKey && current !== state.connectedDocumentKey) {
        var err = new Error("switched");
        err.hostCode = "switched";
        throw err;
      }
      return doc;
    });
  }

  function pollOnce() {
    if (state.busy || state.suppressCapture || !oooClient || !state.projectId || !truth.timelineHead) return Promise.resolve();
    state.busy = true;
    return verifyActiveDocument()
      .then(scanCanvas)
      .then(function (rows) {
        var currMap = rowsToMap(rows);
        if (truth.stage.up) {
          var host = state._hostStage;
          if (host && !host.up) {
            // User undid / deleted our preview layer: the stage is gone, restore Working.
            return clearStage("stage was removed in Illustrator").then(function () {
              return processDiff(currMap);
            });
          }
        }
        return processDiff(currMap);
      })
      .catch(function (err) {
        if (err && err.hostCode === "switched") {
          return evalHostJson("doodGetDocInfo").then(function (doc) {
            disconnectForDocumentChange("Switched to " + (doc.name || "another document") + ".");
            return autoConnectCurrentDocument();
          });
        }
        throw err;
      })
      .then(
        function () {
          state.busy = false;
        },
        function (err) {
          state.busy = false;
          throw err;
        },
      );
  }

  function processDiff(currMap) {
    var d = DoodDiff.diff(canvas, currMap);
    if (DoodDiff.isEmpty(d)) return Promise.resolve();

    if (truth.stage.up) {
      // Lazy Land: the first edit made while a past moment is on stage makes that
      // moment Working first (Rhino LazyLandOnEdit), protecting what was just drawn.
      var stageId = truth.stage.recordId;
      var stageLabel = truth.stage.label;
      var protectKeys = d.creates.map(function (c) {
        return c.key;
      });
      return landTo(stageId, { label: stageLabel, protectKeys: protectKeys, lazy: true }).then(function () {
        return scanCanvas().then(function (rows2) {
          var after = rowsToMap(rows2);
          var userDiff = DoodDiff.diff(canvasBeforeUser(after, protectKeys), after);
          var label = DoodDiff.isEmpty(userDiff) ? "Edit from " + stageLabel : DoodDiff.buildLabel(userDiff) + " (from " + stageLabel + ")";
          return recordDiff(DoodDiff.diff(tipState, after), label, after);
        });
      });
    }

    if (!DoodCanvasTruth.workingIsTip(truth)) {
      // Working is a landed past moment: the record must make the tip equal the
      // canvas, so its deltas are canvas vs tip (not canvas vs previous canvas).
      var reconcile = DoodDiff.diff(tipState, currMap);
      var visible = DoodDiff.buildLabel(d);
      return recordDiff(reconcile, visible + " (from " + (state.landedLabel || "past moment") + ")", currMap);
    }

    var label = DoodDiff.buildLabel(d);
    if (state.lastDiff && DoodDiff.isReverseOf(d, state.lastDiff)) label = "Undo: " + (state.lastLabel || "edit");
    return recordDiff(d, label, currMap);
  }

  function canvasBeforeUser(after, protectKeys) {
    var before = DoodDiff.cloneMap(after);
    protectKeys.forEach(function (k) {
      delete before[k];
    });
    return before;
  }

  /**
   * Build + submit one record from a diff. Local first (canvas/tipState update,
   * geometry hashing), then Core, then Esi mirror. Never blocks Illustrator.
   */
  function recordDiff(d, label, currMap) {
    if (DoodDiff.isEmpty(d)) {
      canvas = currMap;
      return Promise.resolve();
    }
    var newKeys = d.creates.map(function (c) {
      return c.key;
    });
    var blobs = [];
    return resolveNodes(newKeys.concat(d.changes.map(function (c) {
      return c.key;
    })))
      .then(function () {
        return exportGeometryFor(
          newKeys.concat(
            d.changes
              .filter(function (c) {
                return c.geometry || c.style;
              })
              .map(function (c) {
                return c.key;
              }),
          ),
        );
      })
      .then(function (geomRows) {
        var recordId = mintRecordId();
        var deltas = {};
        var moved = [];
        var created = [];
        var modified = [];
        var material = [];
        var removed = [];

        d.creates.forEach(function (c) {
          var nodeId = nodeByKey[c.key];
          if (!nodeId) return;
          var blob = geometryBlobFor(geomRows[c.key]);
          if (blob) blobs.push(blob);
          created.push({ node_id: nodeId, kind: c.kind || "PathItem", class: c.geometricClass || "curve", geometry: blob ? blob.ref : null });
          moved.push({ node_id: nodeId, old_transform: { matrix: identityMatrix() }, new_transform: { matrix: currMap[c.key].oooMatrix } });
        });
        d.changes.forEach(function (c) {
          var nodeId = nodeByKey[c.key];
          if (!nodeId) return;
          var prevEntry = tipState[c.key] || canvas[c.key];
          if (c.moved || c.geometry) {
            moved.push({
              node_id: nodeId,
              old_transform: { matrix: prevEntry ? prevEntry.oooMatrix : identityMatrix() },
              new_transform: { matrix: currMap[c.key].oooMatrix },
            });
          }
          if (c.geometry || c.style) {
            var blob = geometryBlobFor(geomRows[c.key]);
            if (blob) {
              blobs.push(blob);
              var oldRef = prevEntry && prevEntry.geometryRef ? prevEntry.geometryRef : blob.ref;
              if (c.geometry) modified.push({ node_id: nodeId, old_ref: oldRef, new_ref: blob.ref });
              currMap[c.key].geometryRef = blob.ref;
            }
            if (c.style) {
              material.push({
                node_id: nodeId,
                property: "style",
                old_value: prevEntry ? prevEntry.styleSig || null : null,
                new_value: currMap[c.key].styleSig || null,
              });
            }
          }
        });
        d.removed.forEach(function (r) {
          var nodeId = nodeByKey[r.key];
          if (nodeId) removed.push(nodeId);
        });
        d.creates.forEach(function (c) {
          var blob = geometryBlobFor(geomRows[c.key]);
          if (blob && currMap[c.key]) currMap[c.key].geometryRef = blob.ref;
        });

        if (moved.length) deltas.spatial = { moved: moved };
        if (created.length || removed.length || modified.length) {
          deltas.geometry = {};
          if (created.length) deltas.geometry.created = created;
          if (removed.length) deltas.geometry.removed = removed;
          if (modified.length) deltas.geometry.modified = modified;
        }
        if (material.length) deltas.material = { modified: material };

        var classes = DoodDiff.classify(d);
        var record = {
          id: recordId,
          project_id: state.projectId,
          timeline_id: writeTimeline(),
          predecessors: [truth.timelineHead],
          timestamp: isoNow(),
          transaction: { kind: "atomic", label: label },
          deltas: deltas,
          provenance: { actor: actorName(), tool: HOST_TOOL },
          status: "confirmed",
          change_unit_label: label,
          change_classes: classes.change_classes,
          channels: classes.channels,
          host_tool: HOST_TOOL,
        };

        // Local truth first.
        canvas = currMap;
        tipState = DoodDiff.cloneMap(currMap);
        state.lastDiff = d;
        state.lastLabel = label;
        blobs.forEach(function (b) {
          geomStoreLocal(b.hashHex, b.text);
        });

        return submitOrQueue(record).then(function (submitted) {
          DoodCanvasTruth.onRecorded(truth, submitted.timeline_head || submitted.record_id || recordId);
          state.landedLabel = null;
          geomUploadLater(blobs);
          if (submitted.queued) statusConnected("queued offline");
          else statusConnected(label);
          queueMirror(record, classes, label);
          if (!submitted.queued && (d.creates.length || d.removed.length)) captureStill(recordId, label, "witness");
          scheduleHistoryRefresh();
          renderAll();
        });
      });
  }

  /** Export exact geometry (paths + style) for the given keys only. */
  function exportGeometryFor(keys) {
    var want = {};
    keys.forEach(function (k) {
      want[k] = true;
    });
    if (!keys.length) return Promise.resolve({});
    return evalHostJson("doodExportCanvasGeometries").then(function (rows) {
      var out = {};
      (rows || []).forEach(function (r) {
        if (want[r.key]) out[r.key] = r;
      });
      return out;
    });
  }

  /* ---------------------------------------------------- pull + stage */

  function pullFor(recordId) {
    if (pullCache[recordId]) return Promise.resolve(pullCache[recordId]);
    return oooClient.pullConfiguration(state.projectId, recordId).then(function (pull) {
      pullCache[recordId] = pull;
      pullCacheOrder.push(recordId);
      while (pullCacheOrder.length > PULL_CACHE_MAX) delete pullCache[pullCacheOrder.shift()];
      return pull;
    });
  }

  function keyForNode(pull, nodeId) {
    var ref = pull.node_map && pull.node_map[nodeId];
    var prefix = HOST_TOOL + ":";
    if (ref && ref.indexOf(prefix) === 0) return ref.slice(prefix.length);
    for (var k in nodeByKey) if (nodeByKey[k] === nodeId) return k;
    return null;
  }

  function liveEntities(pull) {
    return ((pull && pull.configuration && pull.configuration.entities) || []).filter(function (e) {
      return !e.removed;
    });
  }

  /** Expected canvas map for a record (poses only; used for reopen reconcile). */
  function expectedMapFromPull(pull) {
    var map = {};
    var any = false;
    liveEntities(pull).forEach(function (e) {
      var key = keyForNode(pull, e.node_id);
      if (!key || !e.transform || !e.transform.matrix) return;
      var prev = canvas[key] || tipState[key];
      var m = e.transform.matrix;
      map[key] = Object.assign({}, prev || { key: key, label: key, kind: e.kind }, {
        key: key,
        center: [m[3], m[7]],
        oooMatrix: m,
        styleSig: e.appearance && e.appearance.properties && e.appearance.properties.style != null ? e.appearance.properties.style : prev ? prev.styleSig : "",
      });
      if (!prev) {
        map[key].size = [0, 0];
        map[key].formSig = "";
        map[key].radialSig = "";
      }
      any = true;
    });
    return any || liveEntities(pull).length === 0 ? map : null;
  }

  /** Assignments for stage / Land: exact geometry from the pool when the record has it. */
  function assignmentsFor(recordId, pull) {
    var legacy = legacySnapshot(recordId);
    var rows = [];
    var loads = [];
    liveEntities(pull).forEach(function (e) {
      var key = keyForNode(pull, e.node_id);
      if (!key || !e.transform || !e.transform.matrix) return;
      var row = { key: key, center: centerOf(e.transform.matrix), label: key, kind: e.kind, geometry: null, style: null };
      var src = e.geometry;
      var ref = src && (src.ref || (src.committed ? src.committed : null));
      if (ref && ref.content_hash && String(ref.content_hash).indexOf("sha256:") === 0) {
        var hex = String(ref.content_hash).slice(7);
        loads.push(
          geomLoad(hex).then(function (blob) {
            if (blob && blob.closedPaths) {
              row.geometry = blob.closedPaths;
              row.style = blob.style || null;
              if (blob.name) row.name = blob.name;
            }
          }),
        );
      } else if (legacy && legacy[key]) {
        row.geometry = legacyGeometryToNew(legacy[key]);
      }
      if (canvas[key] && canvas[key].label) row.label = canvas[key].label;
      rows.push(row);
    });
    return Promise.all(loads).then(function () {
      rows.forEach(function (r) {
        if (r.name && r.label === r.key) r.label = r.name;
      });
      var exact = rows.filter(function (r) {
        return r.geometry;
      }).length;
      return { assignments: rows, exact: exact, total: rows.length };
    });
  }

  /**
   * Show a moment on the Echo stage. Never rewrites Working.
   * sticky = user clicked (Here). Hover previews are not sticky.
   */
  function showMoment(recordId, label, sticky) {
    if (!oooClient || !state.projectId || !recordId) return Promise.resolve(false);
    if (DoodCanvasTruth.canvasAlreadyShows(truth, recordId) || (!truth.stage.up && DoodCanvasTruth.workingIs(truth, recordId))) {
      if (truth.stage.up) return clearStage().then(function () {
        return true;
      });
      state.selectedRecordId = recordId;
      setStatus("Here: " + label + " - this is your Working geometry.");
      renderAll();
      return Promise.resolve(true);
    }
    if (truth.stage.up && truth.stage.recordId === recordId) {
      // Click on the moment already previewed: promote Preview to Here (no host work).
      if (sticky && truth.hereRecordId !== recordId) {
        truth.hereRecordId = recordId;
        setStatus("Here: " + label + " (" + truth.stage.previewCount + " shown). Edit to make it Working, or press Land.");
      }
      state.selectedRecordId = recordId;
      renderAll();
      return Promise.resolve(true);
    }
    if (DoodCanvasTruth.workingIs(truth, recordId) && truth.stage.up) {
      return clearStage().then(function () {
        state.selectedRecordId = recordId;
        renderAll();
        return true;
      });
    }
    state.suppressCapture = true;
    var fromCache = Boolean(pullCache[recordId]);
    if (!fromCache) setStatus("Loading " + label + "… canvas still shows " + (truth.stage.up ? truth.stage.label : "Working") + ".");
    return pullFor(recordId)
      .then(function (pull) {
        return assignmentsFor(recordId, pull);
      })
      .then(function (built) {
        return evalHostJson("doodStageShow", [JSON.stringify({ assignments: built.assignments, hiddenKeys: truth.stage.hiddenKeys })]).then(function (res) {
          DoodCanvasTruth.setStage(truth, recordId, label, res.hiddenKeys || [], res.previewCount || 0, sticky);
          state.selectedRecordId = recordId;
          var detail = res.previewCount + " shown";
          if (built.total && built.exact < built.total) detail += ", " + (built.total - built.exact) + " pose-only";
          if (res.missing) detail += ", " + res.missing + " missing";
          setStatus((sticky ? "Here: " : "Preview: ") + label + " (" + detail + "). Edit to make it Working, or press Land.");
          renderAll();
          prefetchNeighbors(recordId);
          return true;
        });
      })
      .catch(function (err) {
        setStatus("Could not show " + label + ": " + (err && err.message ? err.message : String(err)), "warn");
        return false;
      })
      .then(function (ok) {
        state.suppressCapture = false;
        return ok;
      });
  }

  /** Stage left on the artboard by a previous panel session: tear it down before reading Working. */
  function clearLeftoverStage() {
    return evalHostJson("doodStageIntact")
      .then(function (stage) {
        if (!stage || !stage.up) return false;
        return evalHost("doodStageClear", [JSON.stringify({ all: true })]).then(function () {
          DoodCanvasTruth.clearStageFlags(truth);
          setStatus("Cleared a leftover preview. Artboard is back to Working.");
          return true;
        });
      })
      .catch(function () {
        return false;
      });
  }

  function clearStage(reason) {
    if (!truth.stage.up) return Promise.resolve();
    var hidden = truth.stage.hiddenKeys;
    state.suppressCapture = true;
    return evalHost("doodStageClear", [JSON.stringify({ hiddenKeys: hidden, all: !hidden.length })])
      .catch(function () {})
      .then(function () {
        DoodCanvasTruth.clearStageFlags(truth);
        state.selectedRecordId = DoodCanvasTruth.workingRecordIdOrHead(truth);
        state.suppressCapture = false;
        if (reason) setStatus("Back to Working (" + reason + ").");
        renderAll();
      });
  }

  /**
   * Land: the only Working write. Rebuilds exact geometry for `recordId`,
   * removes objects that do not exist at that moment (except protectKeys), and
   * moves canvas truth. Does not create a Core record by itself; the next edit
   * reconciles the tip to the canvas (PastEditReconcile), so nothing hallucinates.
   */
  function landTo(recordId, options) {
    options = options || {};
    var label = options.label || labelFor(recordId);
    if (!oooClient || !state.projectId) return Promise.resolve({ ok: false, message: "Not connected." });
    if (DoodCanvasTruth.workingIs(truth, recordId) && !options.lazy) {
      return clearStage().then(function () {
        setStatus("Working already is " + label + ".");
        return { ok: true };
      });
    }
    state.suppressCapture = true;
    var selection = [];
    return evalHostJson("doodGetSelectionKeys")
      .then(function (keys) {
        selection = keys instanceof Array ? keys : [];
        return pullFor(recordId);
      })
      .then(function (pull) {
        return assignmentsFor(recordId, pull);
      })
      .then(function (built) {
        return evalHostJson("doodLandApply", [
          JSON.stringify({ assignments: built.assignments, protectKeys: options.protectKeys || [], hiddenKeys: truth.stage.hiddenKeys }),
        ]).then(function (res) {
          (res.recreated || []).forEach(function (r) {
            // Recreated item keeps its key via the identity note; node id unchanged.
            if (r.key && nodeByKey[r.key] === undefined && canvas[r.key]) nodeByKey[r.key] = canvas[r.key].nodeId;
          });
          DoodCanvasTruth.setCanvasWorking(truth, recordId);
          state.landedLabel = DoodCanvasTruth.workingIsTip(truth) ? null : label;
          state.selectedRecordId = recordId;
          return scanCanvas().then(function (rows) {
            canvas = rowsToMap(rows);
            // Keep exact refs for Land-ed shapes so a later reshape has an old_ref.
            built.assignments.forEach(function (a) {
              if (canvas[a.key] && a.geometry) canvas[a.key].geometryRef = canvas[a.key].geometryRef || null;
            });
            if (selection.length) evalHost("doodSelectKeys", [JSON.stringify(selection)]).catch(function () {});
            var detail = res.applied + " rebuilt";
            if (res.removed) detail += ", " + res.removed + " removed";
            if (res.missing) detail += ", " + res.missing + " could not be rebuilt";
            if (built.total && built.exact < built.total) detail += ", " + (built.total - built.exact) + " pose-only";
            setStatus((options.lazy ? "Landed on edit: " : "Landed: ") + label + " is now your Working geometry (" + detail + ").");
            renderAll();
            return { ok: true, message: detail };
          });
        });
      })
      .catch(function (err) {
        var msg = err && err.message ? err.message : String(err);
        setStatus("Land failed: " + msg, "error");
        return { ok: false, message: msg };
      })
      .then(function (r) {
        state.suppressCapture = false;
        return r;
      });
  }

  function returnToWorking() {
    if (truth.stage.up) return clearStage("Here cleared");
    if (!DoodCanvasTruth.workingIsTip(truth)) return landTo(truth.timelineHead, { label: "Latest" });
    setStatus("Working is already the latest moment.");
    return Promise.resolve();
  }

  function prefetchNeighbors(recordId) {
    var rows = state.listView === "moments" ? momentsInSpan(state.drillTipId || truth.timelineHead) : [];
    var idx = -1;
    for (var i = 0; i < rows.length; i++) if (rows[i].record_id === recordId) idx = i;
    if (idx < 0) return;
    [rows[idx - 1], rows[idx + 1], rows[idx - 2], rows[idx + 2]].forEach(function (r) {
      if (r && !pullCache[r.record_id]) pullFor(r.record_id).catch(function () {});
    });
  }

  function prefetchDrill(rows) {
    var todo = rows
      .slice()
      .reverse()
      .filter(function (r) {
        return !pullCache[r.record_id];
      })
      .slice(0, DRILL_PREFETCH_CAP);
    var i = 0;
    function next() {
      if (i >= todo.length || !oooClient) return;
      var r = todo[i++];
      pullFor(r.record_id)
        .catch(function () {})
        .then(function () {
          setTimeout(next, 40);
        });
    }
    next();
  }

  /* ------------------------------------------------------------- history */

  var historyTimer = null;
  var lastHistoryAt = 0;

  function scheduleHistoryRefresh() {
    if (historyTimer) return;
    var wait = Math.max(0, HISTORY_REFRESH_MIN_MS - (Date.now() - lastHistoryAt));
    historyTimer = setTimeout(function () {
      historyTimer = null;
      refreshHistory(false).catch(function () {});
    }, wait);
  }

  function refreshHistory(withSeals) {
    if (!oooClient || !state.projectId) {
      renderAll();
      return Promise.resolve();
    }
    lastHistoryAt = Date.now();
    return oooClient
      .getVaultHistory(state.projectId)
      .then(function (history) {
        state.historyEntries = history.entries || [];
        DoodCanvasTruth.onHeadRefreshed(truth, history.timeline_head);
        state.seals = DoodSeals.forProject(state.projectId);
        renderAll();
        if (withSeals) return pullRemoteSeals().then(renderAll);
      })
      .catch(function (err) {
        if (isStaleVaultError(err)) {
          clearLocalAnchor(state.connectedDocumentKey);
          resetConnection();
          setStatus("This vault no longer exists on Doud cloud. Click Connect to start fresh.", "warn");
          return;
        }
        setStatus(err && err.message ? err.message : String(err), "warn");
      });
  }

  function labelFor(recordId) {
    for (var i = 0; i < state.historyEntries.length; i++) {
      if (state.historyEntries[i].record_id === recordId) return state.historyEntries[i].label || recordId;
    }
    var seal = DoodSeals.findByRecord(state.projectId, recordId);
    return seal ? seal.name : recordId;
  }

  function momentsInSpan(tipRecordId) {
    var entries = state.historyEntries || [];
    if (!tipRecordId || !entries.length) return [];
    var order = {};
    for (var i = 0; i < entries.length; i++) order[entries[i].record_id] = i;
    if (order[tipRecordId] === undefined) return [];
    var tipIndex = order[tipRecordId];
    var start = 0;
    (state.seals || []).forEach(function (s) {
      var idx = order[s.record_id];
      if (idx !== undefined && idx < tipIndex) start = Math.max(start, idx + 1);
    });
    return entries.slice(start, tipIndex + 1);
  }

  /* -------------------------------------------------------------- render */

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return iso;
    }
  }

  function readVaultSelect() {
    var el = $("vault-select");
    return el ? el.value : "";
  }

  function refreshVaultSheets() {
    if (!esiConfig || !state.esiProjectId) {
      state.vaultSheets = [];
      return Promise.resolve();
    }
    return esiJson("/api/projects/" + encodeURIComponent(state.esiProjectId) + "/sheets")
      .then(function (res) {
        state.vaultSheets = res && res.sheets instanceof Array ? res.sheets : [];
        renderIdentity();
      })
      .catch(function () {
        return null;
      });
  }

  function renderIdentity() {
    var vault = $("vault-select");
    var sheet = $("sheet-select");
    if (!vault || !sheet || !window.DoudVaultSheet) return;
    var keep = vault.value;
    state.suppressIdentity = true;
    vault.innerHTML = "";
    sheet.innerHTML = "";
    function addOpt(select, value, label) {
      var opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      select.appendChild(opt);
    }
    var seen = {};
    if (!state.projectId) addOpt(vault, "", "Pick a vault…");
    if (state.projectId) {
      addOpt(vault, state.projectId, state.vaultTitle || "This vault");
      seen[state.projectId] = true;
    }
    (state.linkedVaults || []).forEach(function (v) {
      if (!v || !v.vault_id || seen[v.vault_id]) return;
      seen[v.vault_id] = true;
      addOpt(vault, v.vault_id, v.title || "Untitled vault");
    });
    addOpt(vault, DoudVaultSheet.NEW_VAULT, "New vault");
    if (state.projectId) vault.value = state.projectId;
    else if (keep && (keep === DoudVaultSheet.NEW_VAULT || seen[keep])) vault.value = keep;
    else vault.value = "";
    vault.title = state.projectId
      ? "Vault. Pick another to put this sheet on it, or New vault."
      : "Pick a vault for this sheet, or New vault, then Connect.";

    var key = currentSheetKey();
    if (!key) addOpt(sheet, "", "Open a file");
    else addOpt(sheet, key, key);
    var sheetSeen = {};
    if (key) sheetSeen[key.toLowerCase()] = true;
    (state.vaultSheets || []).forEach(function (row) {
      var k = row && row.sheet_key ? String(row.sheet_key) : "";
      if (!k || sheetSeen[k.toLowerCase()]) return;
      sheetSeen[k.toLowerCase()] = true;
      addOpt(sheet, k, k);
    });
    sheet.value = key || "";
    sheet.title = state.connectedDocumentPath
      ? state.connectedDocumentPath
      : key
        ? "Unsaved sheet. Save the .ai to keep this name on disk."
        : "Sheet name is the Illustrator filename.";
    state.suppressIdentity = false;
  }

  function renderHeader() {
    renderIdentity();
  }

  function onVaultSelectChange() {
    if (state.suppressIdentity || state.connecting) return;
    var key = readVaultSelect();
    if (!state.projectId) {
      if (!key) setStatus("Pick a vault for " + (currentSheetKey() || "this sheet") + ", or choose New vault, then Connect.");
      else if (key === DoudVaultSheet.NEW_VAULT) setStatus("New vault. Click Connect to start it for " + (currentSheetKey() || "this sheet") + ".");
      else setStatus("Click Connect to put " + (currentSheetKey() || "this sheet") + " on that vault.");
      return;
    }
    if (!key || key === state.projectId) return;
    var forceNew = key === DoudVaultSheet.NEW_VAULT;
    var title = null;
    (state.linkedVaults || []).forEach(function (v) {
      if (v && v.vault_id === key) title = v.title || null;
    });
    resetConnection();
    connectDocument(forceNew ? { forceNew: true } : { vaultId: key, vaultTitle: title }).catch(function () {});
  }

  function onSheetSelectChange() {
    if (state.suppressIdentity) return;
    var sheet = $("sheet-select");
    var key = currentSheetKey();
    if (!sheet || !sheet.value || sheet.value === key) return;
    var other = sheet.value;
    sheet.value = key || "";
    setStatus("This artboard stays on " + (key || "this sheet") + ". Open " + other + " in Illustrator to work that sheet.");
  }

  /**
   * What Doud may remember (OOO memory layer): vault, sheet, last Seal, moments since it.
   * Read-only view of panel state for hey-dood-ui.js. No network.
   */
  function doudWorkContext() {
    if (!state.projectId) return null;
    var seals = state.seals || [];
    var last = seals.length ? seals[seals.length - 1] : null;
    var since = last ? momentsInSpan(truth.timelineHead).filter(function (e) {
      return e.record_id !== last.record_id;
    }) : (state.historyEntries || []);
    var recent = since.slice(-8).map(function (e) {
      return e.label || "";
    }).filter(Boolean);
    return {
      vault_title: state.vaultTitle || null,
      sheet_name: state.connectedDocumentName || null,
      last_seal: last ? last.name : null,
      seal_count: seals.length,
      moment_count: since.length,
      recent_moments: recent,
    };
  }

  window.DoodPanelContext = {
    work: doudWorkContext,
    geometry: function () {
      return evalHostJson("doodGeometryNote").then(function (raw) {
        return raw && raw.note ? String(raw.note) : "";
      }).catch(function () {
        return "";
      });
    },
    captureBase64: function () {
      return evalHostJson("doodCaptureChroniclePng").then(function (shot) {
        var fs = nodeRequire("fs");
        if (!fs || !shot || !shot.path) return null;
        var bytes = fs.readFileSync(shot.path);
        try { fs.unlinkSync(shot.path); } catch (e) {}
        return bytes.toString("base64");
      }).catch(function () {
        return null;
      });
    },
  };

  function renderList() {
    var list = $("history");
    if (!list) return;
    list.innerHTML = "";
    var back = $("btn-back");
    var title = $("list-title");
    var viewing = DoodCanvasTruth.viewingRecordId(truth);
    if (state.listView === "moments") {
      if (title) title.textContent = "Moments · " + (state.drillLabel || "Seal");
      if (back) back.classList.remove("hidden");
      var moments = momentsInSpan(state.drillTipId || truth.timelineHead).slice().reverse();
      if (!moments.length) {
        list.appendChild(emptyRow("No moments in this span yet."));
        return;
      }
      moments.forEach(function (entry) {
        list.appendChild(momentRow(entry, viewing));
      });
      return;
    }
    if (title) title.textContent = "Seals";
    if (back) back.classList.add("hidden");
    if (!state.projectId) {
      list.appendChild(emptyRow(state.lastError ? "Fix the connection, then Connect." : "Connect to see Seals and Moments for this document."));
      return;
    }
    if (truth.timelineHead) {
      list.appendChild(
        chromeRow({ kind: "working", recordId: truth.timelineHead, name: DoodCanvasTruth.workingIsTip(truth) ? "Working" : "Latest (Working is " + (state.landedLabel || "a past moment") + ")", timestamp: null }, viewing),
      );
    }
    var seals = state.seals.slice().reverse();
    if (!seals.length) list.appendChild(emptyRow("No Seals yet. Press Seal to name this moment."));
    seals.forEach(function (seal) {
      list.appendChild(chromeRow({ kind: "seal", recordId: seal.record_id, name: seal.name, timestamp: seal.sealed_at, seal: seal }, viewing));
    });
  }

  function emptyRow(text) {
    var li = document.createElement("li");
    li.className = "empty";
    li.textContent = text;
    return li;
  }

  function badge(text, cls) {
    var b = document.createElement("span");
    b.className = "row-badge " + (cls || "");
    b.textContent = text;
    return b;
  }

  function chromeRow(row, viewing) {
    var li = document.createElement("li");
    li.setAttribute("data-record", row.recordId);
    if (row.recordId === viewing && truth.stage.up) li.classList.add("staged");
    if (DoodCanvasTruth.workingIs(truth, row.recordId)) li.classList.add("working");
    var top = document.createElement("div");
    top.className = "row-top";
    var kind = document.createElement("span");
    kind.className = "row-kind";
    kind.textContent = row.kind === "working" ? "Working" : "Seal";
    top.appendChild(kind);
    if (row.timestamp) {
      var time = document.createElement("span");
      time.className = "row-time";
      time.textContent = formatTime(row.timestamp);
      top.appendChild(time);
    }
    li.appendChild(top);
    var label = document.createElement("div");
    label.className = "row-label";
    label.textContent = row.name;
    li.appendChild(label);
    if (row.kind === "seal") {
      var actions = document.createElement("div");
      actions.className = "row-actions";
      var rename = document.createElement("button");
      rename.type = "button";
      rename.className = "link";
      rename.textContent = "Rename";
      rename.addEventListener("click", function (e) {
        e.stopPropagation();
        beginRenameSeal(row.seal, li);
      });
      actions.appendChild(rename);
      li.appendChild(actions);
    }
    li.addEventListener("click", function () {
      // Working row follows the head: new moments keep appearing while drilled in.
      openSealSpan(row.kind === "working" ? null : row.recordId, row.kind === "working" ? "Working" : row.name);
    });
    return li;
  }

  function momentRow(entry, viewing) {
    var li = document.createElement("li");
    li.setAttribute("data-record", entry.record_id);
    li.tabIndex = -1;
    if (entry.record_id === state.selectedRecordId) li.classList.add("selected");
    if (entry.record_id === viewing && truth.stage.up) li.classList.add("staged");
    if (DoodCanvasTruth.workingIs(truth, entry.record_id)) li.classList.add("working");
    var top = document.createElement("div");
    top.className = "row-top";
    var time = document.createElement("span");
    time.className = "row-time";
    time.textContent = formatTime(entry.timestamp);
    top.appendChild(time);
    if (DoodCanvasTruth.workingIs(truth, entry.record_id)) top.appendChild(badge("Working", "ok"));
    else if (entry.record_id === viewing && truth.stage.up) top.appendChild(badge(truth.hereRecordId === entry.record_id ? "Here" : "Preview", "accent"));
    li.appendChild(top);
    var label = document.createElement("div");
    label.className = "row-label";
    label.textContent = entry.label || entry.record_id;
    li.appendChild(label);
    li.addEventListener("mouseenter", function () {
      if (leaveTimer) {
        clearTimeout(leaveTimer);
        leaveTimer = null;
      }
      if (hoverTimer) clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () {
        hoverTimer = null;
        if (truth.hereRecordId && truth.hereRecordId !== entry.record_id) {
          showMoment(entry.record_id, entry.label || entry.record_id, false);
        } else if (!truth.hereRecordId) {
          showMoment(entry.record_id, entry.label || entry.record_id, false);
        }
      }, HOVER_DELAY_MS);
    });
    li.addEventListener("click", function () {
      if (hoverTimer) clearTimeout(hoverTimer);
      state.selectedRecordId = entry.record_id;
      showMoment(entry.record_id, entry.label || entry.record_id, true);
    });
    return li;
  }

  function onListLeave() {
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    if (leaveTimer) clearTimeout(leaveTimer);
    leaveTimer = setTimeout(function () {
      leaveTimer = null;
      if (!truth.stage.up) return;
      if (truth.hereRecordId) {
        if (truth.stage.recordId !== truth.hereRecordId) showMoment(truth.hereRecordId, labelFor(truth.hereRecordId), true);
        return;
      }
      clearStage();
    }, HOVER_LEAVE_MS);
  }

  function openSealSpan(tipId, name) {
    var target = tipId || truth.timelineHead;
    state.listView = "moments";
    state.drillTipId = tipId;
    state.drillLabel = name;
    state.selectedRecordId = target;
    renderAll();
    var rows = momentsInSpan(target);
    prefetchDrill(rows);
    showMoment(target, name || target, true);
  }

  function backToSeals() {
    state.listView = "seals";
    state.drillTipId = null;
    state.drillLabel = null;
    renderAll();
  }

  function moveSelection(delta) {
    if (state.listView !== "moments") return;
    var rows = momentsInSpan(state.drillTipId || truth.timelineHead).slice().reverse();
    if (!rows.length) return;
    var idx = -1;
    for (var i = 0; i < rows.length; i++) if (rows[i].record_id === state.selectedRecordId) idx = i;
    var next = Math.max(0, Math.min(rows.length - 1, idx < 0 ? 0 : idx + delta));
    var entry = rows[next];
    state.selectedRecordId = entry.record_id;
    showMoment(entry.record_id, entry.label || entry.record_id, true).then(function () {
      var el = $("history") && $("history").querySelector('[data-record="' + entry.record_id + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    });
  }

  function renderButtons() {
    var connected = Boolean(state.projectId);
    var landBtn = $("btn-land");
    var workingBtn = $("btn-working");
    var sealBtn = $("btn-seal");
    var connectBtn = $("btn-connect");
    var needLand = connected && DoodCanvasTruth.landNeeded(truth);
    if (landBtn) {
      landBtn.disabled = !needLand;
      landBtn.classList.toggle("hidden", !needLand);
    }
    if (workingBtn) {
      var show = connected && (truth.stage.up || !DoodCanvasTruth.workingIsTip(truth));
      workingBtn.disabled = !show;
      workingBtn.classList.toggle("hidden", !show);
      workingBtn.textContent = truth.stage.up ? "Back to Working" : "Return to latest";
    }
    if (sealBtn) sealBtn.disabled = !connected || !truth.timelineHead;
    if (connectBtn) {
      connectBtn.disabled = state.connecting;
      connectBtn.textContent = connected ? "Reconnect" : "Connect";
      connectBtn.classList.toggle("primary", !connected);
    }
    var pv = $("panel-version");
    if (pv) pv.textContent = "Doud " + PANEL_VERSION;
  }

  function renderAll() {
    renderHeader();
    renderList();
    renderButtons();
  }

  function trackedCount() {
    return Object.keys(canvas).length;
  }

  function statusConnected(extra) {
    var j = journal();
    var q = j && state.projectId ? j.statusLine(state.projectId) : "";
    var bits = ["Connected", trackedCount() + " object" + (trackedCount() === 1 ? "" : "s")];
    if (extra) bits.push(extra);
    if (q) bits.push(q);
    setStatus(bits.join(" · "));
  }

  /* ---------------------------------------------------------------- Seal */

  function doSeal() {
    if (!state.projectId || !truth.timelineHead) {
      setStatus("Connect first, then Seal.");
      return;
    }
    var tip = DoodCanvasTruth.workingRecordIdOrHead(truth);
    var name = DoodSeals.defaultSealName();
    var span = momentsInSpan(tip);
    var entry = DoodSeals.upsert({
      project_id: state.projectId,
      timeline_id: writeTimeline(),
      record_id: tip,
      name: name,
      sheet_id: currentSheetKey() || state.connectedDocumentKey,
      sheet_path: state.connectedDocumentPath,
      span_from_record_id: span.length > 1 ? span[0].record_id : null,
    });
    state.seals = DoodSeals.forProject(state.projectId);
    state.listView = "seals";
    state.drillTipId = null;
    renderAll();
    var note = truth.stage.up ? " (sealed your Working geometry, not the preview)" : "";
    setStatus('Sealed "' + name + '". Drawing unchanged' + note + ". Click Rename to name it.");
    postSeal(entry).then(function () {
      mirrorQueue.moments.push(
        momentMirrorFields({
          record_id: tip,
          timeline_id: writeTimeline(),
          label: "[seal] " + name,
          actor: actorName(),
          command: "DoodSeal",
          branch_label: null,
        }),
      );
      scheduleMirrorFlush(0);
      return captureStill(tip, name, "studio");
    }).then(function () {
      return backupTipAi(tip, name);
    });
  }

  function beginRenameSeal(seal, li) {
    if (!seal) return;
    var label = li.querySelector(".row-label");
    if (!label) return;
    var input = document.createElement("input");
    input.type = "text";
    input.maxLength = 80;
    input.value = seal.name;
    input.className = "inline-rename";
    label.replaceWith(input);
    input.focus();
    input.select();
    var done = false;
    function commit(save) {
      if (done) return;
      done = true;
      var next = DoodSeals.sanitizeName(input.value);
      if (save && next && next !== seal.name) {
        var updated = DoodSeals.rename(seal.project_id, seal.record_id, next);
        if (updated) {
          updated.renamed_at = new Date().toISOString();
          state.seals = DoodSeals.forProject(state.projectId);
          postSeal(updated);
          setStatus('Renamed Seal to "' + next + '".');
        }
      }
      renderAll();
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") commit(true);
      if (e.key === "Escape") commit(false);
      e.stopPropagation();
    });
    input.addEventListener("blur", function () {
      commit(true);
    });
    input.addEventListener("click", function (e) {
      e.stopPropagation();
    });
  }

  function beginRenameVault() {
    var select = $("vault-select");
    if (!select || !state.projectId) {
      setStatus("Connect first, then rename the vault.");
      return;
    }
    var input = document.createElement("input");
    input.type = "text";
    input.maxLength = 120;
    input.value = state.vaultTitle || "";
    input.className = "inline-rename vault";
    input.setAttribute("aria-label", "Vault name");
    select.classList.add("hidden");
    select.parentNode.insertBefore(input, select);
    input.focus();
    input.select();
    var done = false;
    function restore() {
      if (input.parentNode) input.parentNode.removeChild(input);
      select.classList.remove("hidden");
      renderIdentity();
    }
    function commit(save) {
      if (done) return;
      done = true;
      var next = String(input.value || "").trim();
      restore();
      if (!save || !next || next === state.vaultTitle) return;
      if (next.length < 2) {
        setStatus("Vault name needs at least 2 characters.", "warn");
        return;
      }
      renameVault(next)
        .then(function () {
          setStatus('Vault renamed to "' + next + '".');
          writeAnchorFromState();
        })
        .catch(function (err) {
          setStatus("Rename failed: " + (err && err.message ? err.message : err), "warn");
        });
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") commit(true);
      if (e.key === "Escape") commit(false);
    });
    input.addEventListener("blur", function () {
      commit(true);
    });
  }

  function writeAnchorFromState() {
    evalHostJson("doodGetDocInfo")
      .then(function (doc) {
        return writeAnchorForDocument(doc, currentAnchor());
      })
      .catch(function () {});
  }

  /* ------------------------------------------------------- doc watching */

  function autoConnectCurrentDocument() {
    if (state.connecting || state.projectId) return Promise.resolve(false);
    return connectDocument({ requireAnchor: true })
      .then(function (pid) {
        return Boolean(pid);
      })
      .catch(function () {
        return false;
      });
  }

  var lastSeenDocKey = null;
  function watchDocuments() {
    if (state.busy || state.connecting) return;
    evalHost("doodGetDocInfo")
      .then(function (raw) {
        var doc = DoodHttp.parseJsonSafe(raw);
        if (!doc || doc.error === "no_doc") {
          state.pendingDocName = null;
          if (state.projectId) disconnectForDocumentChange("No document open. Open or create a file, then Connect.");
          else if (!state.lastError) setStatus("Open a document to begin.");
          lastSeenDocKey = null;
          renderIdentity();
          return;
        }
        var key = documentKeyFromDoc(doc) || "unsaved:" + doc.name;
        state.pendingDocName = doc.name || "";
        if (!state.projectId) renderIdentity();
        if (key === lastSeenDocKey) return;
        lastSeenDocKey = key;
        if (state.projectId && state.connectedDocumentKey && key !== state.connectedDocumentKey && !(state.connectedDocumentKey.indexOf("unsaved:") === 0 && doc.path)) {
          disconnectForDocumentChange("Switched to " + (doc.name || "another document") + ".");
        }
        if (!state.projectId) autoConnectCurrentDocument();
      })
      .catch(function () {});
  }

  /* --------------------------------------------------------------- wiring */

  function wire() {
    var connectBtn = $("btn-connect");
    if (connectBtn) {
      connectBtn.addEventListener("click", function () {
        var key = readVaultSelect();
        var wasConnected = Boolean(state.projectId);
        if (wasConnected) resetConnection();
        var opts = {};
        if (!wasConnected && key === DoudVaultSheet.NEW_VAULT) opts.forceNew = true;
        else if (!wasConnected && key && key !== state.projectId) opts.vaultId = key;
        connectDocument(opts).catch(function () {});
      });
    }
    var retryBtn = $("btn-retry-sync");
    if (retryBtn) {
      retryBtn.addEventListener("click", function () {
        retryBtn.disabled = true;
        flushJournal("retry")
          .then(function () {
            return registerSheet(state.esiProjectId, currentSheetKey());
          })
          .then(function () {
            return flushMirror();
          })
          .then(function () {
            var pending = (state.seals || []).filter(function (s) {
              return s && !s.esi_seal_id;
            });
            return pending.reduce(function (chain, seal) {
              return chain.then(function () {
                return postSeal(seal);
              });
            }, Promise.resolve());
          })
          .then(function () {
            return refreshHistory(true);
          })
          .then(function () {
            retryBtn.disabled = false;
          });
      });
    }
    var refreshBtn = $("btn-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        refreshHistory(true);
      });
    }
    var optionsBtn = $("btn-options");
    var optionsRow = $("options-row");
    if (optionsBtn && optionsRow) {
      optionsBtn.addEventListener("click", function () {
        optionsRow.classList.toggle("hidden");
      });
    }
    var backBtn = $("btn-back");
    if (backBtn) backBtn.addEventListener("click", backToSeals);
    var sealBtn = $("btn-seal");
    if (sealBtn) sealBtn.addEventListener("click", doSeal);
    var landBtn = $("btn-land");
    if (landBtn) {
      landBtn.addEventListener("click", function () {
        var target = DoodCanvasTruth.viewingRecordId(truth);
        if (!target) return;
        landBtn.disabled = true;
        landTo(target, { label: labelFor(target) }).then(function () {
          renderButtons();
          scheduleHistoryRefresh();
        });
      });
    }
    var workingBtn = $("btn-working");
    if (workingBtn) workingBtn.addEventListener("click", returnToWorking);
    var openEsi = $("btn-open-esi");
    if (openEsi) {
      openEsi.addEventListener("click", function () {
        var url = state.esiProjectUrl || (appUrl() ? appUrl() + "/echo/seals" : "https://tryesi.com/echo/seals");
        cs.openURLInDefaultBrowser(url);
      });
    }
    var selfTest = $("btn-selftest");
    if (selfTest) selfTest.addEventListener("click", runSelfTest);
    var list = $("history");
    if (list) {
      list.addEventListener("mouseleave", onListLeave);
      list.addEventListener("keydown", function (e) {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          moveSelection(-1);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          moveSelection(1);
        } else if (e.key === "Escape") {
          e.preventDefault();
          returnToWorking();
        } else if (e.key === "Enter") {
          e.preventDefault();
          var t = DoodCanvasTruth.viewingRecordId(truth);
          if (t && DoodCanvasTruth.landNeeded(truth)) landTo(t, { label: labelFor(t) });
        }
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        moveSelection(e.key === "ArrowUp" ? -1 : 1);
      }
    });
    var vaultSelect = $("vault-select");
    if (vaultSelect) vaultSelect.addEventListener("change", onVaultSelectChange);
    var sheetSelect = $("sheet-select");
    if (sheetSelect) sheetSelect.addEventListener("change", onSheetSelectChange);
    var renameBtn = $("btn-rename-vault");
    if (renameBtn) renameBtn.addEventListener("click", beginRenameVault);
    var scrollUp = $("btn-scroll-up");
    var scrollDown = $("btn-scroll-down");
    if (scrollUp) scrollUp.addEventListener("click", function () {
      moveSelection(-1);
    });
    if (scrollDown) scrollDown.addEventListener("click", function () {
      moveSelection(1);
    });

    // Illustrator app events (best effort; names differ across CEP versions).
    try {
      cs.addEventListener("documentAfterSave", function () {
        if (!state.projectId) return;
        evalHostJson("doodGetDocInfo")
          .then(function (doc) {
            if (!doc || doc.error) return;
            state.connectedDocumentName = doc.name || state.connectedDocumentName;
            state.pendingDocName = state.connectedDocumentName;
            if (doc.path) {
              state.connectedDocumentPath = doc.path;
              state.connectedDocumentKey = documentKeyFromDoc(doc);
            }
            renderIdentity();
            return registerSheet(state.esiProjectId, currentSheetKey());
          })
          .catch(function () {});
        flushJournal("save").then(function () {
          return flushMirror();
        });
        writeAnchorFromState();
      });
      cs.addEventListener("documentAfterActivate", function () {
        setTimeout(watchDocuments, 200);
      });
    } catch (e) {}
  }

  function runSelfTest() {
    var results = [];
    results.push(["diff", DoodDiff.selfTest()]);
    results.push(["canvas truth", DoudCanvasTruth.selfTest()]);
    if (window.DoudVaultSheet) results.push(["vault sheet", DoudVaultSheet.selfTest()]);
    evalHost("doodHostSelfTest")
      .then(function (raw) {
        var host = DoodHttp.parseJsonSafe(raw) || { ok: false, errors: ["no host"] };
        results.push(["host", host]);
      })
      .catch(function (e) {
        results.push(["host", { ok: false, errors: [String(e)] }]);
      })
      .then(function () {
        var failed = results.filter(function (r) {
          return !r[1].ok;
        });
        if (!failed.length) setStatus("Self test: all " + results.length + " suites pass (transport: " + (DoodHttp.hasNode() ? "node" : "fetch") + ").");
        else
          setStatus(
            "Self test failed: " +
              failed
                .map(function (r) {
                  return r[0] + " (" + r[1].errors.join("; ") + ")";
                })
                .join(", "),
            "error",
          );
      });
  }

  function boot() {
    try {
      DoodTheme.bind(cs);
    } catch (e) {}
    wire();
    renderAll();
    setDot("off");
    setStatus("Starting Doud…");
    readConfig()
      .then(function (cfg) {
        if (!cfg) {
          setStatus("Doud is not set up on this PC yet. " + signInHint(), "warn");
          return;
        }
        esiConfig = cfg;
        return ensureEsiSession()
          .then(function () {
            setStatus("Signed in. Looking for a vault for this document…");
            return autoConnectCurrentDocument();
          })
          .then(function (ok) {
            if (!ok && !state.projectId && !state.lastError) setStatus("Ready. Click Connect to start a vault for this document.");
          })
          .catch(function (err) {
            state.lastError = err && err.message ? err.message : String(err);
            setStatus(state.lastError, "error");
          });
      })
      .then(function () {
        renderAll();
        docWatchTimer = setInterval(watchDocuments, 1200);
      });
  }

  boot();
})();
