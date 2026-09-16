/* global CSInterface */
(function () {
  var ECHO_PANEL_VERSION = "1.5.0";
  var cs = new CSInterface();
  var ENGINE_PROFILE = "OOO-ECHO-r1";
  var PROTOCOL = "1.0.0-mvp";
  var timelineId = "tl_main";
  var POLL_MS = 800;
  var MOVE_EPSILON = 1e-4;
  var selectedRecordId = null;
  var captureTimer = null;
  var captureSubmitting = false;
  var tracked = {};

  var state = {
    projectId: null,
    esiProjectId: null,
    timelineHead: null,
    genesisRecordId: null,
    connectedDocumentPath: null,
    connectedDocumentName: null,
    connectedDocumentKey: null,
    landEnabled: true,
    suppressCapture: false,
    landedRecordId: null,
    viewingRecordId: null,
    historyEntries: [],
    seals: [],
    listView: "seals",
    drillTipId: null,
    scrubbingHistory: false,
  };

  function doodSealsApi() {
    return (typeof window !== "undefined" && window.DoodSeals) || null;
  }

  function doodGeometryApi() {
    return (typeof window !== "undefined" && window.DoodGeometry) || null;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function setStatus(text) {
    var el = $("status");
    if (el) el.textContent = text;
  }

  function evalHost(fn, args) {
    return new Promise(function (resolve, reject) {
      var call;
      if (args === undefined || args === null) {
        call = fn + "()";
      } else if (args instanceof Array) {
        call =
          fn +
          "(" +
          args
            .map(function (a) {
              return JSON.stringify(a);
            })
            .join(",") +
          ")";
      } else {
        call = fn + "(" + JSON.stringify(args) + ")";
      }
      cs.evalScript(call, function (result) {
        if (result === "EvalScript error.") {
          reject(new Error("ExtendScript error"));
          return;
        }
        resolve(result);
      });
    });
  }

  function evalHostNoArgs(fn) {
    return evalHost(fn, null);
  }

  function identityMatrix() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  function illustratorMatrixToOoo(ai) {
    return [ai[0], ai[2], 0, ai[4], ai[1], ai[3], 0, ai[5], 0, 0, 1, 0, 0, 0, 0, 1];
  }

  function oooMatrixToIllustrator(m) {
    return [m[0], m[4], m[1], m[5], m[3], m[7]];
  }

  function oooTransformCenter(m) {
    if (!m || m.length < 16) return null;
    return [m[3], m[7]];
  }

  function centersEqual(a, b) {
    if (!a || !b || a.length < 2 || b.length < 2) return false;
    return Math.abs(a[0] - b[0]) <= MOVE_EPSILON && Math.abs(a[1] - b[1]) <= MOVE_EPSILON;
  }

  function poseToOooTransform(aiMatrix, center) {
    var m = illustratorMatrixToOoo(aiMatrix || [1, 0, 0, 1, 0, 0]);
    if (center && center.length >= 2) {
      m[3] = center[0];
      m[7] = center[1];
    }
    return m;
  }

  function poseFromPath(path) {
    var matrix = poseToOooTransform(path.matrix, path.center);
    return { matrix: matrix, center: path.center || oooTransformCenter(matrix) };
  }

  function buildLandAssignments(pull) {
    var entities = (pull.configuration.entities || []).filter(function (e) {
      return !e.removed;
    });
    var byNode = {};
    entities.forEach(function (e) {
      byNode[e.node_id] = e;
    });
    var uuidByNode = {};
    Object.keys(tracked).forEach(function (uuid) {
      if (tracked[uuid] && tracked[uuid].nodeId) uuidByNode[tracked[uuid].nodeId] = uuid;
    });
    var assignments = [];
    entities.forEach(function (entity) {
      if (!entity.transform || !entity.transform.matrix) return;
      var ref = pull.node_map && pull.node_map[entity.node_id];
      var uuid = null;
      var prefix = "illustrator:";
      if (ref && ref.indexOf(prefix) === 0) uuid = ref.slice(prefix.length);
      else if (uuidByNode[entity.node_id]) uuid = uuidByNode[entity.node_id];
      if (!uuid) return;
      assignments.push({
        uuid: uuid,
        matrix: oooMatrixToIllustrator(entity.transform.matrix),
        center: oooTransformCenter(entity.transform.matrix),
      });
    });
    return { assignments: assignments, entityCount: entities.length };
  }

  function matricesEqual(a, b) {
    if (!a || !b || a.length !== 16 || b.length !== 16) return false;
    for (var i = 0; i < 16; i++) {
      if (Math.abs(a[i] - b[i]) > MOVE_EPSILON) return false;
    }
    return true;
  }

  function isoNow() {
    return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  function OooHttpClient(baseUrl, bearerToken) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.bearerToken = bearerToken || null;
  }

  OooHttpClient.prototype.setBaseAddress = function (url) {
    this.baseUrl = url.replace(/\/+$/, "");
  };

  OooHttpClient.prototype.setBearerToken = function (token) {
    this.bearerToken = token;
  };

  OooHttpClient.prototype.headers = function () {
    var h = { "Content-Type": "application/json" };
    if (this.bearerToken) h.Authorization = "Bearer " + this.bearerToken;
    return h;
  };

  OooHttpClient.prototype.request = function (path, init) {
    var self = this;
    var url = self.baseUrl + "/" + path.replace(/^\//, "");
    return fetch(url, {
      method: init && init.method ? init.method : "GET",
      headers: Object.assign({}, self.headers(), (init && init.headers) || {}),
      body: init && init.body ? init.body : undefined,
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (body) {
          throw new Error("OOO " + res.status + ": " + (body || res.statusText));
        });
      }
      return res.json();
    });
  };

  OooHttpClient.prototype.createProject = function (name) {
    return this.request("v1/projects", {
      method: "POST",
      body: JSON.stringify({ name: name }),
    });
  };

  OooHttpClient.prototype.submitRecord = function (projectId, record) {
    return this.request("v1/projects/" + projectId + "/records", {
      method: "POST",
      body: JSON.stringify(record),
    });
  };

  function journalApi() {
    return (typeof window !== "undefined" && window.OooCaptureJournal) || null;
  }

  /** Submit to Core or enqueue offline (Illustrator A3 journal). */
  function submitRecordOrQueue(projectId, record) {
    var j = journalApi();
    if (!j || !oooClient) {
      return oooClient.submitRecord(projectId, record).then(function (submitted) {
        return {
          queued: false,
          record_id: (submitted && submitted.record_id) || (record && record.id) || "",
          timeline_head:
            (submitted && (submitted.timeline_head || submitted.record_id)) ||
            (record && record.id) ||
            "",
          response: submitted,
        };
      });
    }
    return j.submitOrQueue(oooClient, projectId, record, state.timelineHead).then(function (result) {
      if (result.queued) {
        var line = j.statusLine(projectId);
        setStatus(line || "Queued locally - will sync when Core is reachable.");
      }
      return result;
    });
  }

  function flushCaptureJournal(reason) {
    var j = journalApi();
    if (!j || !oooClient || !state.projectId) return Promise.resolve({ flushed: 0, failures: 0 });
    return j.flush(oooClient, state.projectId).then(function (result) {
      if (result.flushed > 0) {
        setStatus(
          result.flushed === 1
            ? "Flushed 1 queued edit (" + (reason || "sync") + ")"
            : "Flushed " + result.flushed + " queued edits (" + (reason || "sync") + ")"
        );
      } else if (j.pendingCount(state.projectId) > 0) {
        setStatus(j.statusLine(state.projectId) || "Queue still pending.");
      }
      return result;
    });
  }

  OooHttpClient.prototype.getHistory = function (projectId, timeline) {
    var q = encodeURIComponent(timeline || timelineId);
    return this.request("v1/projects/" + projectId + "/history?timeline=" + q);
  };

  OooHttpClient.prototype.resolveNode = function (projectId, nativeRef) {
    return this.request("v1/projects/" + projectId + "/nodes/resolve", {
      method: "POST",
      body: JSON.stringify({ native_ref: nativeRef, mint: true }),
    });
  };

  OooHttpClient.prototype.pullConfiguration = function (projectId, at, targetTool, timeline) {
    var params = new URLSearchParams({
      at: at,
      target_tool: targetTool || "illustrator",
      timeline: timeline || timelineId,
    });
    return this.request("v1/projects/" + projectId + "/pull-configuration?" + params.toString());
  };

  var oooClient = null;
  var esiConfig = null;

  function readConfigFromNode() {
    try {
      var fs = require("fs");
      var path = require("path");
      var home = process.env.USERPROFILE || process.env.HOME || "";
      var candidates = [];
      if (home) candidates.push(path.join(home, ".esi", "config.json"));
      try {
        if (window.__adobe_cep__ && window.__adobe_cep__.getSystemPath) {
          var extPath = window.__adobe_cep__.getSystemPath("extension");
          candidates.push(path.join(extPath, "esi-config.json"));
        }
      } catch (e) {}
      for (var i = 0; i < candidates.length; i++) {
        var p = candidates[i];
        if (!fs.existsSync(p)) continue;
        var raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim();
        if (!raw || raw.charAt(0) !== "{") continue;
        var cfg = JSON.parse(raw);
        if (cfg.appUrl && cfg.accessToken) return cfg;
      }
    } catch (e) {}
    return null;
  }

  function resolveEchoProfileId(appUrl) {
    var raw = String(appUrl || "").trim();
    var host = raw.toLowerCase();
    try {
      if (raw.indexOf("://") < 0) raw = "https://" + raw;
      host = new URL(raw).hostname.toLowerCase();
    } catch (e) {
      host = raw.replace(/^https?:\/\//, "").split("/")[0] || raw;
    }
    if (host === "esi-test.vercel.app" || host.indexOf("esi-test") === 0 || host.indexOf("m7k9n2") === 0) {
      return "esi-test";
    }
    if (host === "tryesi.com" || host === "www.tryesi.com" || host.indexOf("p4x2q8") === 0 || host.indexOf("tryesi") >= 0) {
      return "tryesi";
    }
    return host.replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "unknown";
  }

  function esiHomeDir() {
    var path = require("path");
    var home = process.env.USERPROFILE || process.env.HOME || "";
    return home ? path.join(home, ".esi") : "";
  }

  function enterEchoRefreshLock(profileId) {
    try {
      var fs = require("fs");
      var path = require("path");
      var lockDir = path.join(esiHomeDir(), "profiles", profileId + ".refresh.lockdir");
      fs.mkdirSync(path.join(esiHomeDir(), "profiles"), { recursive: true });
      function tryOnce() {
        try {
          fs.mkdirSync(lockDir);
          return true;
        } catch (e) {
          return false;
        }
      }
      if (tryOnce()) return Promise.resolve(lockDir);
      return new Promise(function (resolve) {
        var start = Date.now();
        var timer = setInterval(function () {
          if (tryOnce()) {
            clearInterval(timer);
            resolve(lockDir);
          } else if (Date.now() - start > 20000) {
            clearInterval(timer);
            resolve(null);
          }
        }, 250);
      });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function exitEchoRefreshLock(lockDir) {
    if (!lockDir) return;
    try {
      require("fs").rmdirSync(lockDir);
    } catch (e) {}
  }

  function writeConfigToNode(cfg) {
    try {
      var fs = require("fs");
      var path = require("path");
      var home = esiHomeDir();
      if (!home) return;
      var dir = home;
      var profiles = path.join(dir, "profiles");
      fs.mkdirSync(profiles, { recursive: true });
      var profileId = resolveEchoProfileId(cfg.appUrl);
      cfg.activeProfile = profileId;
      var json = JSON.stringify(cfg, null, 2);
      var tmp = path.join(profiles, ".tmp-" + Date.now() + ".json");
      fs.writeFileSync(tmp, json, "utf8");
      fs.copyFileSync(tmp, path.join(profiles, profileId + ".json"));
      var cfgPath = path.join(dir, "config.json");
      var writeActive = true;
      try {
        if (fs.existsSync(cfgPath)) {
          var cur = JSON.parse(fs.readFileSync(cfgPath, "utf8").replace(/^\uFEFF/, ""));
          var curId = cur.activeProfile || resolveEchoProfileId(cur.appUrl);
          if (curId && curId !== profileId) writeActive = false;
        }
      } catch (e3) {}
      if (writeActive) fs.copyFileSync(tmp, cfgPath);
      try { fs.unlinkSync(tmp); } catch (e4) {}
      try {
        if (window.__adobe_cep__ && window.__adobe_cep__.getSystemPath) {
          var extPath = window.__adobe_cep__.getSystemPath("extension");
          fs.writeFileSync(path.join(extPath, "esi-config.json"), json, "utf8");
        }
      } catch (e2) {}
      esiConfig = cfg;
    } catch (e) {}
  }

  function tokenExpiresWithin(accessToken, withinSeconds) {
    try {
      var parts = String(accessToken).split(".");
      if (parts.length < 2) return true;
      var payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (payload.length % 4) payload += "=";
      var json = JSON.parse(atob(payload));
      if (!json.exp) return true;
      return json.exp * 1000 <= Date.now() + withinSeconds * 1000;
    } catch (e) {
      return true;
    }
  }

  function echoLeaseApi() {
    try {
      if (typeof window !== "undefined" && window.EchoDeviceLease) return window.EchoDeviceLease;
    } catch (e0) {}
    try {
      return require("./echo-device-lease.js");
    } catch (e1) {
      return null;
    }
  }

  function hasLiveDeviceLease(cfg, nowMs) {
    var api = echoLeaseApi();
    if (api && typeof api.hasLiveDeviceLease === "function") {
      return api.hasLiveDeviceLease(cfg, nowMs);
    }
    nowMs = typeof nowMs === "number" ? nowMs : Date.now();
    var lease =
      cfg && typeof cfg.deviceLeaseToken === "string"
        ? cfg.deviceLeaseToken.trim()
        : "";
    if (!lease) return false;
    var raw =
      cfg && typeof cfg.deviceLeaseExpiresAt === "string"
        ? cfg.deviceLeaseExpiresAt.trim()
        : "";
    if (!raw) return true;
    var exp = Date.parse(raw);
    return Number.isFinite(exp) ? exp > nowMs : true;
  }

  function esiAuthHeaders(cfg, nowMs) {
    var api = echoLeaseApi();
    if (api && typeof api.authHeaders === "function") return api.authHeaders(cfg, nowMs);
    var headers = {};
    var lease =
      cfg && typeof cfg.deviceLeaseToken === "string" ? cfg.deviceLeaseToken.trim() : "";
    if (lease) headers["x-echo-device-lease"] = lease;
    if (
      !hasLiveDeviceLease(cfg, nowMs) &&
      cfg &&
      typeof cfg.accessToken === "string" &&
      cfg.accessToken.trim()
    ) {
      headers.Authorization = "Bearer " + cfg.accessToken.trim();
    }
    return headers;
  }

  function refreshEsiAccessToken(cfg) {
    // If the device lease is still live, we should not churn GoTrue refresh tokens.
    if (hasLiveDeviceLease(cfg)) return Promise.resolve(false);
    if (!cfg || !cfg.refreshToken || !cfg.appUrl) return Promise.resolve(false);
    var profileId = resolveEchoProfileId(cfg.appUrl);
    return enterEchoRefreshLock(profileId).then(function (lockDir) {
      try {
        var fs = require("fs");
        var path = require("path");
        var profilePath = path.join(esiHomeDir(), "profiles", profileId + ".json");
        if (fs.existsSync(profilePath)) {
          try {
            var disk = JSON.parse(fs.readFileSync(profilePath, "utf8").replace(/^\uFEFF/, ""));
            if (disk.refreshToken) cfg.refreshToken = disk.refreshToken;
            if (disk.accessToken) cfg.accessToken = disk.accessToken;
          } catch (e) {}
        }
      } catch (e) {}
      if (cfg.accessToken && !tokenExpiresWithin(cfg.accessToken, 600)) {
        exitEchoRefreshLock(lockDir);
        writeConfigToNode(cfg);
        return true;
      }
      return fetch(cfg.appUrl.replace(/\/+$/, "") + "/api/desktop/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: cfg.refreshToken }),
      })
        .then(function (res) {
          if (!res.ok) return null;
          return res.json();
        })
        .then(function (body) {
          if (!body || !body.token) return false;
          cfg.accessToken = body.token;
          if (body.refresh_token) cfg.refreshToken = body.refresh_token;
          writeConfigToNode(cfg);
          return true;
        })
        .catch(function () {
          return false;
        })
        .then(function (ok) {
          exitEchoRefreshLock(lockDir);
          return ok;
        });
    });
  }

  function requestOooSession(cfg) {
    return fetch(cfg.appUrl.replace(/\/+$/, "") + "/api/ooo/session", {
      headers: esiAuthHeaders(cfg),
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return null;
        })
        .then(function (session) {
          return { status: res.status, ok: res.ok, session: session };
        });
    });
  }

  function applyOooSession(cfg, session) {
    if (!session || !session.ready) {
      throw new Error("Esi subscription not active - check /billing");
    }
    var endpoint = session.ooo_endpoint || cfg.ooo_endpoint;
    if (!endpoint) throw new Error("Echo cloud not configured on Esi");
    cfg.ooo_endpoint = endpoint;
    writeConfigToNode(cfg);
    if (!oooClient) oooClient = new OooHttpClient(endpoint);
    oooClient.setBaseAddress(endpoint);
    if (session.core_token) oooClient.setBearerToken(session.core_token);
    return session;
  }

  function loadEsiConfig() {
    var fromNode = readConfigFromNode();
    if (fromNode) {
      esiConfig = fromNode;
      return Promise.resolve(fromNode);
    }
    return evalHostNoArgs("echoReadEsiConfig").then(function (raw) {
      if (!raw) throw new Error("Run Dood first (/dood).");
      var trimmed = String(raw).replace(/^\uFEFF/, "").trim();
      if (trimmed.charAt(0) !== "{") throw new Error("Run Dood first (/dood).");
      var parsed = JSON.parse(trimmed);
      if (parsed.error) throw new Error("Run Dood first (/dood).");
      if (!parsed.appUrl || !parsed.accessToken) {
        throw new Error("Dood incomplete - re-download from /dood");
      }
      esiConfig = parsed;
      return parsed;
    });
  }

  function ensureEsiSession() {
    return loadEsiConfig().then(function (cfg) {
      if (!cfg.appUrl || !cfg.accessToken) {
        throw new Error("Dood incomplete - re-download from /dood");
      }
      function loadSession() {
        return requestOooSession(cfg);
      }
      function maybeProactiveRefresh() {
        if (
          cfg.refreshToken
          && cfg.accessToken
          && !hasLiveDeviceLease(cfg)
          && tokenExpiresWithin(cfg.accessToken, 600)
        ) {
          return refreshEsiAccessToken(cfg);
        }
        return Promise.resolve();
      }
      return maybeProactiveRefresh()
        .then(loadSession)
        .then(function (result) {
          if (result.status === 401 && cfg.refreshToken) {
            return refreshEsiAccessToken(cfg).then(function (refreshed) {
              if (!refreshed) {
                throw new Error("Re-run Dood from /dood once to enable auto-renewal (or renew parking permit)");
              }
              return loadSession();
            });
          }
          return result;
        })
        .then(function (result) {
          if (result.status === 401) {
            throw new Error("Re-run Dood from /dood to authorize this PC");
          }
          if (!result.ok) throw new Error("Esi session failed (" + result.status + ")");
          return applyOooSession(cfg, result.session);
        });
    });
  }

  function mintRecordId() {
    var n = Math.floor(1000 + Math.random() * 9000);
    var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    return "rec_" + stamp + n;
  }

  function nativeRef(uuid) {
    return "illustrator:" + uuid;
  }

  function bootstrapRecord(projectId, recordId) {
    return {
      id: recordId,
      project_id: projectId,
      timeline_id: timelineId,
      predecessors: [recordId],
      timestamp: isoNow(),
      transaction: { kind: "atomic", label: "Project genesis" },
      provenance: { actor: "illustrator-user", tool: "illustrator" },
      status: "confirmed",
    };
  }

  function classifyChange(moves, creates, removed, reshapes) {
    reshapes = reshapes || [];
    var change_classes = [];
    var channels = [];
    if (creates.length > 0) change_classes.push("CREATED");
    if (removed.length > 0) change_classes.push("REMOVED");
    if (moves.length > 0) change_classes.push("MOVED");
    if (reshapes.length > 0) change_classes.push("RESHAPED");
    if (moves.length > 0) channels.push("spatial");
    if (creates.length > 0 || removed.length > 0 || reshapes.length > 0) channels.push("geometry");
    return { change_classes: change_classes, channels: channels };
  }

  function decorateRecord(record, classes) {
    record.change_unit_label = record.transaction && record.transaction.label;
    record.change_classes = (classes && classes.change_classes) || [];
    record.channels = (classes && classes.channels) || [];
    record.host_tool = "illustrator";
    return record;
  }

  function spatialBatch(projectId, recordId, predecessor, moves, creates, removedNodeIds, label, reshapes) {
    var moved = moves
      .map(function (move) {
        return {
          node_id: move.nodeId,
          old_transform: { matrix: move.oldMatrix },
          new_transform: { matrix: move.newMatrix },
        };
      })
      .concat(
        creates.map(function (create) {
          return {
            node_id: create.nodeId,
            old_transform: { matrix: identityMatrix() },
            new_transform: { matrix: create.matrix },
          };
        }),
      );
    var created = creates.map(function (create) {
      return { node_id: create.nodeId, kind: create.kind, class: create.geometricClass };
    });
    var deltas = {};
    if (created.length > 0 || removedNodeIds.length > 0 || (reshapes && reshapes.length > 0)) {
      deltas.geometry = {};
      if (created.length > 0) deltas.geometry.created = created;
      if (removedNodeIds.length > 0) deltas.geometry.removed = removedNodeIds;
      if (reshapes && reshapes.length > 0) {
        deltas.geometry.reshaped = reshapes.map(function (r) {
          return { node_id: r.nodeId };
        });
      }
    }
    if (moved.length > 0) deltas.spatial = { moved: moved };
    return decorateRecord(
      {
        id: recordId,
        project_id: projectId,
        timeline_id: timelineId,
        predecessors: [predecessor],
        timestamp: isoNow(),
        transaction: { kind: "atomic", label: label },
        deltas: deltas,
        provenance: { actor: "illustrator-user", tool: "illustrator" },
        status: "confirmed",
      },
      classifyChange(moves, creates, removedNodeIds, reshapes || []),
    );
  }

  function buildLabel(moves, creates, removed, reshapes) {
    reshapes = reshapes || [];
    if (reshapes.length === 1 && moves.length === 0 && creates.length === 0 && removed.length === 0) {
      return "Reshape: " + reshapes[0].label;
    }
    if (moves.length === 1 && creates.length === 0 && removed.length === 0 && reshapes.length === 0) {
      return "Move: " + moves[0].label;
    }
    if (creates.length === 1 && moves.length === 0 && removed.length === 0 && reshapes.length === 0) {
      return "Create: " + creates[0].label;
    }
    if (removed.length === 1 && moves.length === 0 && creates.length === 0 && reshapes.length === 0) {
      return "Delete: " + (removed[0].label || "object");
    }
    var parts = [];
    if (creates.length) parts.push("create " + creates.length);
    if (moves.length) parts.push("move " + moves.length);
    if (reshapes.length) parts.push("reshape " + reshapes.length);
    if (removed.length) parts.push("delete " + removed.length);
    return "Edit (" + parts.join(", ") + ")";
  }

  function actionRecord(projectId, recordId, predecessor, label, reshapes) {
    return decorateRecord(
      {
        id: recordId,
        project_id: projectId,
        timeline_id: timelineId,
        predecessors: [predecessor],
        timestamp: isoNow(),
        transaction: { kind: "atomic", label: label },
        provenance: { actor: "illustrator-user", tool: "illustrator" },
        status: "confirmed",
      },
      classifyChange([], [], [], reshapes || []),
    );
  }

  function esiProjectIdFromUrl(url) {
    if (!url) return null;
    var trimmed = String(url).replace(/\/+$/, "");
    var slash = trimmed.lastIndexOf("/");
    if (slash < 0 || slash >= trimmed.length - 1) return null;
    return trimmed.slice(slash + 1);
  }

  function loadLocalSeals() {
    var api = doodSealsApi();
    state.seals = api && state.projectId ? api.forProject(state.projectId) : [];
    return state.seals;
  }

  function momentsInSpan(tipRecordId) {
    var entries = state.historyEntries || [];
    if (!tipRecordId || !entries.length) return [];
    var order = {};
    for (var i = 0; i < entries.length; i++) order[entries[i].record_id] = i;
    if (order[tipRecordId] === undefined) return [];
    var tipIndex = order[tipRecordId];
    var sealTips = (state.seals || [])
      .map(function (s) {
        return { id: s.record_id, index: order[s.record_id] };
      })
      .filter(function (s) {
        return s.index !== undefined;
      })
      .sort(function (a, b) {
        return a.index - b.index;
      });
    var start = 0;
    for (var s = 0; s < sealTips.length; s++) {
      if (sealTips[s].index < tipIndex) start = sealTips[s].index + 1;
    }
    return entries.slice(start, tipIndex + 1);
  }

  function clearEchoStage() {
    state.scrubbingHistory = false;
    state.viewingRecordId = null;
    return evalHostNoArgs("echoUnhideAll").catch(function () {
      return "{}";
    });
  }

  function snapshotAfterRecord(recordId) {
    var geo = doodGeometryApi();
    if (!geo || !state.projectId || !recordId) return Promise.resolve(false);
    return evalHostNoArgs("echoExportCanvasGeometries")
      .then(function (raw) {
        var rows = JSON.parse(raw);
        if (rows.error || !(rows instanceof Array)) return false;
        return geo.saveSnapshot(state.projectId, recordId, geo.snapshotFromExport(rows));
      })
      .catch(function () {
        return false;
      });
  }

  function captureChronicleStill(recordId, label, role) {
    if (!esiConfig || !esiConfig.appUrl || !state.esiProjectId) return Promise.resolve();
    return evalHostNoArgs("echoCaptureChroniclePng").then(function (raw) {
      var shot = JSON.parse(raw);
      if (shot.error || !shot.path) throw new Error(shot.error || "Capture unavailable");
      var fs = require("fs");
      var bytes = fs.readFileSync(shot.path);
      fs.unlinkSync(shot.path);
      return fetch(esiConfig.appUrl.replace(/\/+$/, "") + "/api/projects/" + state.esiProjectId + "/ooo/viewport", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, esiAuthHeaders(esiConfig)),
        body: JSON.stringify({ client_event_id: recordId, label: label, role: role || "witness", preview_base64: bytes.toString("base64") }),
      }).then(function (response) { if (!response.ok) throw new Error("Capture upload failed (" + response.status + ")"); });
    }).catch(function (error) { setStatus("Drawing saved; Chronicle still needs sync: " + error.message); });
  }

  function postChronicleEvent(record, classes) {
    if (!esiConfig || !esiConfig.appUrl || !state.esiProjectId || !record) return Promise.resolve();
    var headers = Object.assign({ "Content-Type": "application/json" }, esiAuthHeaders(esiConfig));
    var event = {
      client_event_id: record.id,
      event_kind: "action",
      event_name: "illustrator_action",
      change_unit_label: (record.transaction && record.transaction.label) || record.id,
      branch_name: "main",
      source_tool: "illustrator",
      actor_type: "human",
      happened_at: record.timestamp,
      payload: {
        actor_label: "Owner",
        record_id: record.id,
        timeline_id: timelineId,
        host_tool: "illustrator",
        branch_kind: "main",
        change_classes: (classes && classes.change_classes) || record.change_classes || [],
        channels: (classes && classes.channels) || record.channels || [],
      },
    };
    return fetch(esiConfig.appUrl.replace(/\/+$/, "") + "/api/projects/" + state.esiProjectId + "/ooo/events", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        ensure_genesis: true,
        vault_id: state.projectId,
        events: [event],
      }),
    }).catch(function () {
      return null;
    });
  }

  function postEchoSeal(entry) {
    if (!esiConfig || !esiConfig.appUrl || !entry) return Promise.resolve();
    var headers = Object.assign({ "Content-Type": "application/json" }, esiAuthHeaders(esiConfig));
    return fetch(esiConfig.appUrl.replace(/\/+$/, "") + "/api/ooo/seals", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        vault_id: entry.project_id,
        tip_record_id: entry.record_id,
        timeline_id: entry.timeline_id || timelineId,
        sheet_id: entry.sheet_id,
        sheet_path: entry.sheet_path,
        name: entry.name,
        kind: "manual",
        note: entry.name,
        actor: "illustrator-user",
        pin_status: "esi_only",
      }),
    }).catch(function () {
      return null;
    });
  }

  var lastHistoryRefresh = 0;
  function maybeRefreshHistory(force) {
    var now = Date.now();
    if (!force && now - lastHistoryRefresh < 400) return Promise.resolve();
    lastHistoryRefresh = now;
    return refreshHistory();
  }

  function linkVault(vaultId, title) {
    if (!esiConfig || !esiConfig.appUrl) return Promise.resolve(null);
    var headers = Object.assign({ "Content-Type": "application/json" }, esiAuthHeaders(esiConfig));
    if (!headers["x-echo-device-lease"] && !headers.Authorization) return Promise.resolve(null);
    return fetch(esiConfig.appUrl.replace(/\/+$/, "") + "/api/ooo/projects/link", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ vault_id: vaultId, title: title }),
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .catch(function () {
        return null;
      });
  }

  function parseAnchor(json) {
    try {
      var a = JSON.parse(json);
      if (!a || !a.vault_id) return null;
      return a;
    } catch (e) {
      return null;
    }
  }

  function normalizeDocName(name) {
    return String(name || "")
      .replace(/\.aic$/i, "")
      .replace(/\.ai$/i, "")
      .replace(/\s*\(\d+\)\s*$/g, "")
      .trim()
      .toLowerCase();
  }

  function documentKeysMatch(currentKey, expectedKey) {
    if (!currentKey || !expectedKey) return false;
    return normalizeDocumentKey(currentKey) === normalizeDocumentKey(expectedKey);
  }

  function documentKeyFromDoc(doc) {
    if (!doc) return "";
    if (doc.key) return normalizeDocumentKey(doc.key);
    if (doc.path) return normalizeDocumentKey(doc.path);
    if (doc.instance_id) return "unsaved:" + (doc.name || "document") + ":" + doc.instance_id;
    return "";
  }

  function isUnboundUnsavedDoc(doc) {
    return Boolean(doc && !doc.path && !doc.instance_id);
  }

  function normalizeDocumentKey(key) {
    if (!key) return "";
    if (String(key).indexOf("unsaved:") === 0) return String(key);
    return normalizeDocPath(key);
  }

  function echoAnchorStoreDir() {
    var path = require("path");
    var home = process.env.USERPROFILE || process.env.HOME || "";
    return path.join(home, ".esi", "echo-illustrator");
  }

  function echoAnchorFileName(key) {
    var crypto = require("crypto");
    var normalized = normalizeDocumentKey(key);
    if (normalized.indexOf("unsaved:") === 0) {
      return normalized.replace(/[^a-zA-Z0-9._-]/g, "_") + ".json";
    }
    return "file-" + crypto.createHash("sha1").update(normalized).digest("hex").slice(0, 20) + ".json";
  }

  function readLocalAnchor(key) {
    try {
      var fs = require("fs");
      var path = require("path");
      var file = path.join(echoAnchorStoreDir(), "anchors", echoAnchorFileName(key));
      if (!fs.existsSync(file)) return null;
      var raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim();
      return parseAnchor(raw);
    } catch (e) {
      return null;
    }
  }

  function writeLocalAnchor(key, anchor) {
    var fs = require("fs");
    var path = require("path");
    var dir = path.join(echoAnchorStoreDir(), "anchors");
    fs.mkdirSync(dir, { recursive: true });
    var file = path.join(dir, echoAnchorFileName(key));
    fs.writeFileSync(file, JSON.stringify(anchor, null, 2), "utf8");
  }

  function writeActiveSession(doc, anchor) {
    try {
      var fs = require("fs");
      var path = require("path");
      var dir = echoAnchorStoreDir();
      fs.mkdirSync(dir, { recursive: true });
      var payload = {
        document_key: documentKeyFromDoc(doc),
        document_name: doc.name || "document",
        host_path: doc.path || null,
        unsaved: !doc.path,
        vault_id: anchor.vault_id,
        ooo_endpoint: anchor.ooo_endpoint,
        last_synced_record_id: anchor.last_synced_record_id || null,
        updated_at: isoNow(),
      };
      fs.writeFileSync(path.join(dir, "active-session.json"), JSON.stringify(payload, null, 2), "utf8");
    } catch (e) {}
  }

  function clearLocalAnchor(key) {
    try {
      var fs = require("fs");
      var path = require("path");
      var file = path.join(echoAnchorStoreDir(), "anchors", echoAnchorFileName(key));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (e) {}
  }

  function clearAnchorForDocument(doc) {
    if (!doc) return Promise.resolve();
    clearLocalAnchor(documentKeyFromDoc(doc));
    if (!doc.path) return Promise.resolve();
    return evalHost("echoDeleteAnchor", doc.path).catch(function () {
      return null;
    });
  }

  function isStaleVaultError(err) {
    var msg = err && err.message ? err.message : String(err);
    return msg.indexOf("404") >= 0 || msg.toLowerCase().indexOf("project not found") >= 0;
  }

  function resetConnectionState() {
    stopCapture();
    state.projectId = null;
    state.timelineHead = null;
    state.genesisRecordId = null;
    state.connectedDocumentKey = null;
    state.connectedDocumentPath = null;
    state.connectedDocumentName = null;
    state.landedRecordId = null;
    state.viewingRecordId = null;
    state.scrubbingHistory = false;
    state.suppressCapture = false;
    state.historyEntries = [];
    state.seals = [];
    state.esiProjectId = null;
    state.listView = "seals";
    state.drillTipId = null;
    selectedRecordId = null;
    tracked = {};
    renderList();
    updateButtons();
  }

  function disconnectForDocumentChange(message) {
    resetConnectionState();
    setStatus(message);
  }

  function ensureDocumentBinding() {
    return evalHostNoArgs("echoGetDocInfo")
      .then(function (raw) {
        var doc = JSON.parse(raw);
        if (doc.error === "no_doc") {
          if (state.projectId) disconnectForDocumentChange("No document open.");
          return null;
        }
        var key = documentKeyFromDoc(doc);
        if (state.projectId && state.connectedDocumentKey && key !== state.connectedDocumentKey) {
          disconnectForDocumentChange("Switched document - click Connect on this file.");
        }
        return doc;
      })
      .catch(function () {
        return null;
      });
  }

  function bindUnsavedDocument(doc) {
    if (!isUnboundUnsavedDoc(doc)) return Promise.resolve(doc);
    return evalHostNoArgs("echoBindDocInstance").then(function (raw) {
      var bound = JSON.parse(raw);
      if (bound.error) throw new Error(bound.error);
      doc.instance_id = bound.instance_id;
      doc.key = bound.key;
      return doc;
    });
  }

  function createFreshProject(doc) {
    var title = (doc.name || "Illustrator vault").replace(/\.[^.]+$/, "") || "Illustrator vault";
    return oooClient.createProject(title).then(function (created) {
      return created.project_id;
    });
  }

  function loadProjectHistory(doc, projectId) {
    return oooClient.getHistory(projectId, timelineId).catch(function (err) {
      if (!isStaleVaultError(err)) throw err;
      return clearAnchorForDocument(doc).then(function () {
        return createFreshProject(doc).then(function (newPid) {
          return {
            entries: [],
            timeline_head: null,
            _replacedStaleVault: true,
            _projectId: newPid,
          };
        });
      });
    });
  }

  function readAnchorForDocument(doc) {
    var key = documentKeyFromDoc(doc);
    if (!key) return Promise.resolve(null);
    var local = readLocalAnchor(key);
    if (local) return Promise.resolve(local);
    if (!doc.path) return Promise.resolve(null);
    return evalHost("echoReadAnchor", doc.path).then(function (anchorJson) {
      if (!anchorJson) return null;
      return parseAnchor(anchorJson);
    });
  }

  function writeAnchorForDocument(doc, anchor) {
    var key = documentKeyFromDoc(doc);
    anchor.document_key = key;
    anchor.host_name = doc.name || "document";
    anchor.host_path = doc.path || null;
    anchor.unsaved = !doc.path;
    writeLocalAnchor(key, anchor);
    writeActiveSession(doc, anchor);
    if (!doc.path) return Promise.resolve({ ok: true, storage: "local" });
    return evalHost("echoWriteAnchor", [doc.path, JSON.stringify(anchor, null, 2)]).then(function (raw) {
      var result = JSON.parse(raw);
      if (result.error) throw new Error(result.error);
      return result;
    });
  }

  function maybeMigrateSavedDocument(doc) {
    var currentKey = documentKeyFromDoc(doc);
    if (!state.connectedDocumentKey || currentKey === state.connectedDocumentKey) return Promise.resolve();
    if (state.connectedDocumentKey.indexOf("unsaved:") !== 0 || !doc.path) return Promise.resolve();
    state.connectedDocumentKey = currentKey;
    state.connectedDocumentPath = doc.path;
    if (!state.projectId || !oooClient) return Promise.resolve();
    var anchor = {
      vault_id: state.projectId,
      ooo_endpoint: oooClient.baseUrl,
      protocol: PROTOCOL,
      engine_profile_id: ENGINE_PROFILE,
      host_path: doc.path,
      host_name: doc.name,
      document_key: currentKey,
      unsaved: false,
      last_synced_record_id: state.timelineHead,
    };
    return writeAnchorForDocument(doc, anchor);
  }

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return iso;
    }
  }

  function setListTitle(text) {
    var el = $("list-title");
    if (el) el.textContent = text;
  }

  function renderList() {
    var list = $("history");
    if (!list) return;
    list.innerHTML = "";
    var back = $("btn-back");
    if (state.listView === "moments") {
      setListTitle("Moments");
      if (back) back.classList.remove("hidden");
      var moments = momentsInSpan(state.drillTipId || state.timelineHead);
      moments
        .slice()
        .reverse()
        .forEach(function (entry) {
          list.appendChild(momentRow(entry));
        });
      return;
    }
    setListTitle("Seals");
    if (back) back.classList.add("hidden");
    if (state.timelineHead) {
      list.appendChild(
        chromeRow({
          kind: "working",
          recordId: state.timelineHead,
          name: "Working",
          timestamp: null,
        }),
      );
    }
    loadLocalSeals()
      .slice()
      .reverse()
      .forEach(function (seal) {
        list.appendChild(
          chromeRow({
            kind: "seal",
            recordId: seal.record_id,
            name: seal.name,
            timestamp: seal.sealed_at,
          }),
        );
      });
  }

  function chromeRow(row) {
    var li = document.createElement("li");
    if (row.recordId === selectedRecordId && state.listView === "seals") li.classList.add("selected");
    var kind = document.createElement("div");
    kind.className = "row-kind";
    kind.textContent = row.kind === "working" ? "Working" : "Seal";
    var label = document.createElement("div");
    label.className = "row-label";
    label.textContent = row.name;
    li.appendChild(kind);
    if (row.timestamp) {
      var time = document.createElement("div");
      time.className = "row-time";
      time.textContent = formatTime(row.timestamp);
      li.appendChild(time);
    }
    li.appendChild(label);
    li.addEventListener("click", function () {
      openSealSpan(row.recordId, row.name);
    });
    return li;
  }

  function momentRow(entry) {
    var li = document.createElement("li");
    if (entry.record_id === selectedRecordId) li.classList.add("selected");
    var time = document.createElement("div");
    time.className = "row-time";
    time.textContent = formatTime(entry.timestamp);
    var label = document.createElement("div");
    label.className = "row-label";
    var text = entry.label || entry.record_id;
    if (entry.record_id === state.landedRecordId) text = "[landed] " + text;
    else if (entry.record_id === state.viewingRecordId && entry.record_id !== state.landedRecordId) {
      text = "[viewing] " + text;
    }
    label.textContent = text;
    li.appendChild(time);
    li.appendChild(label);
    li.addEventListener("click", function () {
      selectedRecordId = entry.record_id;
      state.viewingRecordId = entry.record_id;
      renderList();
      updateButtons();
      previewAt(entry.record_id, entry.label || entry.record_id);
    });
    return li;
  }

  function openSealSpan(tipId, name) {
    state.listView = "moments";
    state.drillTipId = tipId;
    selectedRecordId = tipId;
    renderList();
    updateButtons();
    previewAt(tipId, name || tipId);
  }

  function backToSeals() {
    state.listView = "seals";
    state.drillTipId = null;
    selectedRecordId = null;
    renderList();
    updateButtons();
  }

  function updateButtons() {
    var connected = Boolean(state.projectId);
    var landBtn = $("btn-land");
    var latestBtn = $("btn-latest");
    var sealBtn = $("btn-seal");
    var showLand = connected && lookingAtPast();
    if (landBtn) {
      landBtn.disabled = !showLand;
      if (showLand) landBtn.classList.remove("hidden");
      else landBtn.classList.add("hidden");
    }
    if (latestBtn) latestBtn.disabled = !connected || !state.timelineHead || !state.landEnabled;
    if (sealBtn) sealBtn.disabled = !connected || !state.timelineHead;
  }

  function trackedCount() {
    return Object.keys(tracked).length;
  }

  function statusConnected(extra) {
    var bits = [
      "Connected",
      trackedCount() + " object(s) tracked",
      state.connectedDocumentKey && state.connectedDocumentKey.indexOf("unsaved:") === 0
        ? "unsaved doc"
        : "capturing edits",
    ];
    if (extra) bits.push(extra);
    setStatus(bits.join(" · "));
  }

  function historyIsGenesisOnly(history) {
    if (!history || !history.entries || history.entries.length === 0) return true;
    if (history.entries.length === 1) {
      var label = (history.entries[0].label || "").toLowerCase();
      return label.indexOf("genesis") >= 0;
    }
    return false;
  }

  function submitInitialSnapshot() {
    if (!oooClient || !state.projectId || !state.timelineHead) return Promise.resolve(false);
    var items = [];
    Object.keys(tracked).forEach(function (uuid) {
      items.push(tracked[uuid]);
    });
    if (items.length === 0) return Promise.resolve(false);
    captureSubmitting = true;
    var creates = items.map(function (t) {
      return {
        nodeId: t.nodeId,
        uuid: t.uuid,
        label: t.label,
        kind: t.kind || "PathItem",
        geometricClass: t.geometricClass || "curve",
        matrix: t.matrix,
      };
    });
    var recordId = mintRecordId();
    var label =
      creates.length === 1
        ? "Create: " + creates[0].label
        : "Open: " + creates.length + " objects";
    var record = spatialBatch(
      state.projectId,
      recordId,
      state.timelineHead,
      [],
      creates,
      [],
      label,
    );
    return submitRecordOrQueue(state.projectId, record)
      .then(function (submitted) {
        state.timelineHead = submitted.timeline_head || submitted.record_id || recordId;
        return snapshotAfterRecord(recordId).then(function () {
          if (!submitted.queued) return postChronicleEvent(record, classifyChange([], creates, [], [])).then(function () { return captureChronicleStill(recordId, "Connected drawing"); });
        }).then(function () {
          return true;
        });
      })
      .finally(function () {
        captureSubmitting = false;
      });
  }

  function normalizeDocPath(path) {
    if (!path) return "";
    return String(path).replace(/\\/g, "/").toLowerCase();
  }

  function verifyActiveDocument() {
    return evalHostNoArgs("echoGetDocInfo").then(function (raw) {
      var doc = JSON.parse(raw);
      if (doc.error === "no_doc") throw new Error("No open document.");
      return maybeMigrateSavedDocument(doc).then(function () {
        if (!state.connectedDocumentKey) return doc;
        var current = documentKeyFromDoc(doc);
        if (!documentKeysMatch(current, state.connectedDocumentKey)) {
          disconnectForDocumentChange("Switched document - click Connect on this file.");
          throw new Error("Switched document - click Connect on this file.");
        }
        state.connectedDocumentKey = current;
        return doc;
      });
    });
  }

  function startCapture() {
    stopCapture();
    captureTimer = setInterval(function () {
      pollOnce().catch(function (err) {
        setStatus("Capture: " + (err.message || String(err)));
      });
    }, POLL_MS);
  }

  function stopCapture() {
    if (captureTimer) {
      clearInterval(captureTimer);
      captureTimer = null;
    }
  }

  function baselinePaths() {
    return evalHostNoArgs("echoListPaths").then(function (raw) {
      var paths = JSON.parse(raw);
      if (paths.error) throw new Error("Could not read artwork: " + paths.error);
      if (!(paths instanceof Array)) throw new Error("Could not read artwork from document.");
      var chain = Promise.resolve();
      paths.forEach(function (p) {
        chain = chain.then(function () {
          var oooMatrix = illustratorMatrixToOoo(p.matrix);
          return oooClient.resolveNode(state.projectId, nativeRef(p.uuid)).then(function (resolved) {
            tracked[p.uuid] = {
              uuid: p.uuid,
              label: p.label,
              kind: p.kind || "PathItem",
              geometricClass: p.geometricClass || "curve",
              matrix: oooMatrix,
              geometrySig: p.geometrySig || "",
              nodeId: resolved.node_id,
            };
          });
        });
      });
      return chain.then(function () {
        return paths.length;
      });
    });
  }

  function exitPreviewAfterEdit() {
    state.scrubbingHistory = false;
    state.viewingRecordId = null;
    selectedRecordId = state.timelineHead;
    renderList();
    updateButtons();
    return evalHostNoArgs("echoUnhideAll").catch(function () {
      return "{}";
    });
  }

  function pollOnce() {
    if (captureSubmitting || !oooClient || !state.projectId || state.suppressCapture) {
      return Promise.resolve();
    }
    if (!state.timelineHead) return Promise.resolve();
    return verifyActiveDocument()
      .then(function () {
        return evalHostNoArgs("echoListPaths");
      })
      .then(function (raw) {
        var paths = JSON.parse(raw);
        if (paths.error) throw new Error("Artwork scan failed: " + paths.error);
        if (!(paths instanceof Array)) return;
        var seen = {};
        var moves = [];
        var creates = [];
        var removed = [];
        var reshapes = [];
        var removedUuids = [];
        paths.forEach(function (p) {
          seen[p.uuid] = true;
          var oooMatrix = illustratorMatrixToOoo(p.matrix);
          var t = tracked[p.uuid];
          if (!t) {
            creates.push({
              uuid: p.uuid,
              label: p.label,
              matrix: oooMatrix,
              kind: p.kind || "PathItem",
              geometricClass: p.geometricClass || "curve",
              geometrySig: p.geometrySig || "",
            });
            return;
          }
          var matrixChanged = !matricesEqual(t.matrix, oooMatrix);
          var geometryChanged = (p.geometrySig || "") !== (t.geometrySig || "");
          if (matrixChanged) {
            moves.push({
              nodeId: t.nodeId,
              oldMatrix: t.matrix,
              newMatrix: oooMatrix,
              label: t.label,
            });
            t.matrix = oooMatrix;
          }
          if (geometryChanged && !matrixChanged) {
            reshapes.push({ label: t.label, nodeId: t.nodeId });
          }
          if (geometryChanged) t.geometrySig = p.geometrySig;
        });
        Object.keys(tracked).forEach(function (uuid) {
          if (!seen[uuid]) {
            removed.push({ nodeId: tracked[uuid].nodeId, label: tracked[uuid].label });
            removedUuids.push(uuid);
          }
        });
        if (
          moves.length === 0 &&
          creates.length === 0 &&
          removed.length === 0 &&
          reshapes.length === 0
        ) {
          return;
        }
        var resumePreview = Promise.resolve();
        if (state.scrubbingHistory || state.viewingRecordId) {
          resumePreview = exitPreviewAfterEdit();
        }
        captureSubmitting = true;
        return resumePreview.then(function () {
          var createChain = Promise.resolve();
          creates.forEach(function (c) {
            createChain = createChain.then(function () {
              return oooClient.resolveNode(state.projectId, nativeRef(c.uuid)).then(function (resolved) {
                c.nodeId = resolved.node_id;
                tracked[c.uuid] = {
                  uuid: c.uuid,
                  label: c.label,
                  kind: c.kind || "PathItem",
                  matrix: c.matrix,
                  geometrySig: c.geometrySig || "",
                  nodeId: resolved.node_id,
                };
              });
            });
          });
          return createChain.then(function () {
            var recordId = mintRecordId();
            var label = buildLabel(moves, creates, removed, reshapes);
            var removedIds = removed.map(function (r) {
              return r.nodeId;
            });
            var classes = classifyChange(moves, creates, removed, reshapes);
            var record = spatialBatch(
              state.projectId,
              recordId,
              state.timelineHead,
              moves,
              creates,
              removedIds,
              label,
              reshapes,
            );
            if (
              reshapes.length > 0 &&
              moves.length === 0 &&
              creates.length === 0 &&
              removed.length === 0
            ) {
              record = actionRecord(state.projectId, recordId, state.timelineHead, label, reshapes);
            }
            return submitRecordOrQueue(state.projectId, record).then(function (submitted) {
              state.timelineHead = submitted.timeline_head || submitted.record_id || recordId;
              removedUuids.forEach(function (uuid) {
                delete tracked[uuid];
              });
              if (submitted.queued) {
                statusConnected("queued offline");
              } else {
                statusConnected("new edit while previewing - returned to Latest");
              }
              return snapshotAfterRecord(recordId)
                .then(function () {
                  if (!submitted.queued) return postChronicleEvent(record, classes).then(function () { return captureChronicleStill(recordId, label); });
                })
                .then(function () {
                  return maybeRefreshHistory(true);
                });
            });
          });
        });
      })
      .finally(function () {
        captureSubmitting = false;
      });
  }

  function refreshHistory() {
    if (!oooClient || !state.projectId) {
      setStatus("Not connected - open a document and click Connect.");
      renderList();
      updateButtons();
      return Promise.resolve();
    }
    return oooClient
      .getHistory(state.projectId, timelineId)
      .then(function (history) {
        state.timelineHead = history.timeline_head || state.timelineHead;
        state.historyEntries = history.entries || [];
        loadLocalSeals();
        statusConnected(history.entries.length + " moment(s)");
        renderList();
        updateButtons();
      })
      .catch(function (err) {
        if (isStaleVaultError(err)) {
          return evalHostNoArgs("echoGetDocInfo")
            .then(function (raw) {
              var doc = JSON.parse(raw);
              return clearAnchorForDocument(doc).then(function () {
                resetConnectionState();
                setStatus("Old vault not found on Echo cloud - click Connect to start fresh.");
                renderList();
                updateButtons();
              });
            })
            .catch(function () {
              resetConnectionState();
              setStatus("Old vault not found - click Connect to start fresh.");
            });
        }
        setStatus(err.message || String(err));
      });
  }

  function landAt(recordId, options) {
    options = options || {};
    var previewOnly = Boolean(options.previewOnly);
    var displayLabel = options.label || recordId;
    if (!oooClient || !state.projectId) {
      return Promise.resolve({ ok: false, message: "Not connected." });
    }
    state.suppressCapture = true;
    return oooClient
      .pullConfiguration(state.projectId, recordId, "illustrator", timelineId)
      .then(function (pull) {
        var built = buildLandAssignments(pull);
        var assignments = built.assignments;
        if (assignments.length === 0 && built.entityCount > 0) {
          throw new Error("Could not map cloud state to canvas objects.");
        }
        var geo = doodGeometryApi();
        if (geo) {
          assignments = geo.attach(assignments, geo.loadSnapshot(state.projectId, recordId));
        }
        return evalHost("echoApplyLandState", [
          JSON.stringify({ assignments: assignments, previewOnly: previewOnly }),
        ]).then(
          function (raw) {
            var result = JSON.parse(raw);
            if (result.error) throw new Error(result.error);
            state.viewingRecordId = recordId;
            selectedRecordId = recordId;
            if (!previewOnly) {
              state.landedRecordId = recordId;
              state.scrubbingHistory = false;
            } else {
              state.scrubbingHistory = true;
            }
            return baselinePaths().then(function () {
              var detail = result.applied + " posed on canvas";
              if (result.hidden > 0) detail += ", " + result.hidden + " hidden from later steps";
              if (result.removed > 0) detail += ", " + result.removed + " removed from later steps";
              if (result.missing > 0) detail += ", " + result.missing + " missing on canvas";
              if (result.geometries > 0) detail += ", " + result.geometries + " shapes restored";
              var prefix = previewOnly ? "Preview" : "Landed";
              return {
                ok: true,
                previewOnly: previewOnly,
                message: prefix + ": " + displayLabel + " - " + detail,
              };
            });
          },
        );
      })
      .catch(function (err) {
        return { ok: false, message: err.message || String(err) };
      })
      .finally(function () {
        state.suppressCapture = false;
      });
  }

  function previewAt(recordId, label) {
    return landAt(recordId, { previewOnly: true, label: label }).then(function (result) {
      if (result.ok) {
        setStatus(result.message + " - click Land to stay, Latest to return");
        renderList();
      } else {
        setStatus(result.message);
      }
      return result;
    });
  }

  function connectDocument() {
    return ensureEsiSession()
      .then(function () {
        return evalHostNoArgs("echoGetDocInfo");
      })
      .then(function (raw) {
        var doc = JSON.parse(raw);
        if (doc.error === "no_doc") throw new Error("Open a document first.");
        return bindUnsavedDocument(doc).then(function (boundDoc) {
          state.connectedDocumentPath = boundDoc.path || null;
          state.connectedDocumentName = boundDoc.name || "";
          state.connectedDocumentKey = documentKeyFromDoc(boundDoc);
          var projectId = null;
          return readAnchorForDocument(boundDoc).then(function (anchor) {
            if (anchor && anchor.vault_id) projectId = anchor.vault_id;
            if (anchor && anchor.esi_project_id) state.esiProjectId = anchor.esi_project_id;
            else if (anchor && anchor.esi_project_url) {
              state.esiProjectId = esiProjectIdFromUrl(anchor.esi_project_url);
            }
            return { doc: boundDoc, projectId: projectId };
          });
        });
      })
      .then(function (ctx) {
        var doc = ctx.doc;
        var projectId = ctx.projectId;
        var chain = Promise.resolve(projectId);
        if (!projectId) {
          chain = createFreshProject(doc);
        }
        return chain.then(function (pid) {
          state.projectId = pid;
          tracked = {};
          return loadProjectHistory(doc, pid).then(function (history) {
            if (history._replacedStaleVault && history._projectId) {
              pid = history._projectId;
              state.projectId = pid;
            }
            var genesisOnly = historyIsGenesisOnly(history);
            var head =
              history.timeline_head ||
              (history.entries && history.entries.length > 0
                ? history.entries[history.entries.length - 1].record_id
                : null);
            if (!head) {
              var genesisId = mintRecordId();
              return submitRecordOrQueue(pid, bootstrapRecord(pid, genesisId)).then(function (submitted) {
                head = submitted.timeline_head || genesisId;
                state.genesisRecordId = genesisId;
                state.timelineHead = head;
                return { pid: pid, doc: doc, head: head, genesisOnly: true, replacedStale: history._replacedStaleVault };
              });
            }
            state.timelineHead = head;
            state.genesisRecordId =
              history.entries && history.entries.length > 0 ? history.entries[0].record_id : head;
            return { pid: pid, doc: doc, head: head, genesisOnly: genesisOnly, replacedStale: history._replacedStaleVault };
          });
        });
      })
      .then(function (ctx) {
        return baselinePaths().then(function (pathCount) {
          var afterBaseline = Promise.resolve();
          if (ctx.genesisOnly && pathCount > 0) {
            afterBaseline = submitInitialSnapshot();
          }
          return afterBaseline.then(function () {
            return linkVault(ctx.pid, ctx.doc.name).then(function (link) {
              state.esiProjectId =
                (link && (link.esi_project_id || esiProjectIdFromUrl(link.esi_project_url))) ||
                state.esiProjectId;
              var anchor = {
                vault_id: ctx.pid,
                ooo_endpoint: oooClient.baseUrl,
                protocol: PROTOCOL,
                engine_profile_id: ENGINE_PROFILE,
                esi_project_id: state.esiProjectId,
                esi_project_url: link && link.esi_project_url ? link.esi_project_url : null,
                host_path: state.connectedDocumentPath,
                host_name: ctx.doc.name,
                document_key: state.connectedDocumentKey,
                unsaved: !ctx.doc.path,
                last_synced_record_id: state.timelineHead,
              };
              return writeAnchorForDocument(ctx.doc, anchor);
            });
          });
        });
      })
      .then(function () {
        startCapture();
        return flushCaptureJournal("ooo_connect").then(function () {
          return pollOnce().then(function () {
            return state.projectId;
          });
        });
      });
  }

  function onConnect() {
    var btn = $("btn-connect");
    if (btn) btn.disabled = true;
    connectDocument()
      .then(function (projectId) {
        return refreshHistory().then(function () {
          var j = journalApi();
          var q = j ? j.statusLine(projectId) : "";
          statusConnected("vault " + projectId + (q ? " · " + q : ""));
        });
      })
      .catch(function (err) {
        setStatus(err.message || String(err));
      })
      .then(function () {
        if (btn) btn.disabled = false;
        updateButtons();
      });
  }

  function onRetrySync() {
    var btn = $("btn-retry-sync");
    if (btn) btn.disabled = true;
    flushCaptureJournal("history_retry")
      .then(function () {
        return refreshHistory();
      })
      .finally(function () {
        if (btn) btn.disabled = false;
        updateButtons();
      });
  }

  function tryAutoConnect() {
    return ensureEsiSession()
      .then(function () {
        return evalHostNoArgs("echoGetDocInfo");
      })
      .then(function (raw) {
        var doc = JSON.parse(raw);
        if (doc.error === "no_doc") return false;
        if (!doc.path) return false;
        var docKey = documentKeyFromDoc(doc);
        if (!docKey) return false;
        return readAnchorForDocument(doc).then(function (anchor) {
          if (!anchor || !anchor.vault_id) return false;
          state.projectId = anchor.vault_id;
          state.esiProjectId = anchor.esi_project_id || esiProjectIdFromUrl(anchor.esi_project_url);
          state.connectedDocumentPath = doc.path || null;
          state.connectedDocumentName = doc.name || "";
          state.connectedDocumentKey = docKey;
          return ensureEsiSession()
            .then(function () {
              return loadProjectHistory(doc, anchor.vault_id);
            })
            .then(function (history) {
              if (history._replacedStaleVault && history._projectId) {
                state.projectId = history._projectId;
              }
              state.timelineHead = history.timeline_head || null;
              state.genesisRecordId =
                history.entries && history.entries.length > 0
                  ? history.entries[0].record_id
                  : state.timelineHead;
              var genesisOnly = historyIsGenesisOnly(history);
              return baselinePaths().then(function (pathCount) {
                if (genesisOnly && pathCount > 0) {
                  return submitInitialSnapshot();
                }
              });
            })
            .then(function () {
              startCapture();
              return pollOnce().then(function () {
                return true;
              });
            });
        });
      })
      .catch(function () {
        return false;
      });
  }

  function selectedLabel() {
    for (var i = 0; i < state.historyEntries.length; i++) {
      if (state.historyEntries[i].record_id === selectedRecordId) {
        return state.historyEntries[i].label || selectedRecordId;
      }
    }
    return selectedRecordId || "moment";
  }

  function lookingAtPast() {
    return Boolean(
      state.landEnabled &&
        selectedRecordId &&
        state.timelineHead &&
        selectedRecordId !== state.timelineHead,
    );
  }

  function beginSeal() {
    var input = $("seal-name");
    if (input && !String(input.value || "").trim()) {
      input.focus();
      setStatus("Name this Seal. The drawing stays where it is.");
      return;
    }
    commitSeal();
  }

  function cancelSeal() {
    var input = $("seal-name");
    if (input) input.value = "";
    setStatus("Seal cancelled. Drawing unchanged.");
  }

  function commitSeal() {
    var api = doodSealsApi();
    var input = $("seal-name");
    var name = api ? api.sanitizeName(input && input.value) : String((input && input.value) || "").trim();
    if (!name) {
      setStatus("Seal needs a name.");
      return;
    }
    if (!api || !state.projectId || !state.timelineHead) {
      setStatus("Cannot Seal until Connect finishes.");
      return;
    }
    var go = Promise.resolve();
    if (state.scrubbingHistory || state.viewingRecordId) {
      go = clearEchoStage();
    }
    go.then(function () {
      var span = momentsInSpan(state.timelineHead);
      var fromId = span.length > 1 ? span[0].record_id : null;
      var entry = api.upsert({
        project_id: state.projectId,
        timeline_id: timelineId,
        record_id: state.timelineHead,
        name: name,
        sheet_id: state.connectedDocumentKey,
        sheet_path: state.connectedDocumentPath,
        span_from_record_id: fromId,
      });
      if (input) input.value = "";
      state.listView = "seals";
      state.drillTipId = null;
      selectedRecordId = entry && entry.record_id;
      loadLocalSeals();
      renderList();
      updateButtons();
      setStatus('Sealed "' + name + '". Drawing unchanged.');
      return postEchoSeal(entry).then(function () { return captureChronicleStill(entry.record_id, name, "studio"); });
    });
  }

  var connectBtn = $("btn-connect");
  if (connectBtn) connectBtn.addEventListener("click", onConnect);
  var retryBtn = $("btn-retry-sync");
  if (retryBtn) retryBtn.addEventListener("click", onRetrySync);
  var refreshBtn = $("btn-refresh");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      refreshHistory();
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
  if (sealBtn) sealBtn.addEventListener("click", beginSeal);
  var sealName = $("seal-name");
  if (sealName) {
    sealName.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        beginSeal();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        cancelSeal();
      }
    });
  }
  var sealSave = $("btn-seal-save");
  if (sealSave) sealSave.addEventListener("click", commitSeal);
  var sealCancel = $("btn-seal-cancel");
  if (sealCancel) sealCancel.addEventListener("click", cancelSeal);
  var landBtn = $("btn-land");
  if (landBtn) {
    landBtn.addEventListener("click", function () {
      if (!selectedRecordId) return;
      landBtn.disabled = true;
      landAt(selectedRecordId, { previewOnly: false, label: selectedLabel() })
        .then(function (result) {
          setStatus(result.message);
          if (result.ok) refreshHistory();
        })
        .finally(function () {
          updateButtons();
        });
    });
  }
  var latestBtn = $("btn-latest");
  if (latestBtn) {
    latestBtn.addEventListener("click", function () {
      if (!state.timelineHead) return;
      latestBtn.disabled = true;
      landAt(state.timelineHead, { previewOnly: false, label: "Latest" })
        .then(function (result) {
          setStatus(result.message);
          if (result.ok) {
            selectedRecordId = state.timelineHead;
            state.listView = "seals";
            state.drillTipId = null;
            refreshHistory();
          }
        })
        .finally(function () {
          updateButtons();
        });
    });
  }

  function scrollHistory(delta) {
    var list = $("history");
    if (!list) return;
    list.scrollTop = Math.max(0, Math.min(list.scrollHeight - list.clientHeight, list.scrollTop + delta));
  }

  var scrollUp = $("btn-scroll-up");
  var scrollDown = $("btn-scroll-down");
  if (scrollUp) {
    scrollUp.addEventListener("click", function () {
      scrollHistory(-72);
    });
  }
  if (scrollDown) {
    scrollDown.addEventListener("click", function () {
      scrollHistory(72);
    });
  }

  var verEl = $("panel-version");
  if (verEl) verEl.textContent = "v" + ECHO_PANEL_VERSION;

  ensureDocumentBinding().then(function () {
    return tryAutoConnect();
  }).then(function (ok) {
    if (ok) {
      setStatus("Auto-connected from saved-file anchor.");
      refreshHistory();
    } else {
      setStatus("Open a document, then click Connect. New unsaved files start with a fresh timeline.");
      updateButtons();
    }
  });

  setInterval(function () {
    ensureDocumentBinding().catch(function () {});
  }, POLL_MS);
})();

