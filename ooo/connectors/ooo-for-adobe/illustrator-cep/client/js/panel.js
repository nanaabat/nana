/* global CSInterface */
(function () {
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
    timelineHead: null,
    genesisRecordId: null,
    connectedDocumentPath: null,
    landEnabled: true,
    suppressCapture: false,
  };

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

  function loadEsiConfig() {
    return evalHostNoArgs("echoReadEsiConfig").then(function (raw) {
      if (!raw || raw.indexOf("{") !== 0) throw new Error("Run Echo Setup first (/echo).");
      esiConfig = JSON.parse(raw);
      return esiConfig;
    });
  }

  function ensureEsiSession() {
    return loadEsiConfig().then(function (cfg) {
      if (!cfg.appUrl || !cfg.accessToken) {
        throw new Error("Echo Setup incomplete - re-download from /echo");
      }
      return fetch(cfg.appUrl.replace(/\/+$/, "") + "/api/ooo/session", {
        headers: { Authorization: "Bearer " + cfg.accessToken },
      })
        .then(function (res) {
          if (res.status === 401) throw new Error("Esi session expired - sign in again at /echo");
          if (!res.ok) throw new Error("Esi session failed (" + res.status + ")");
          return res.json();
        })
        .then(function (session) {
          if (!session.ready) throw new Error("Esi subscription not active - check /billing");
          var endpoint = session.ooo_endpoint || cfg.ooo_endpoint;
          if (!endpoint) throw new Error("Echo cloud not configured on Esi");
          if (!oooClient) oooClient = new OooHttpClient(endpoint);
          oooClient.setBaseAddress(endpoint);
          if (session.core_token) oooClient.setBearerToken(session.core_token);
          return session;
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

  function spatialBatch(projectId, recordId, predecessor, moves, creates, removedNodeIds, label) {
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
    if (created.length > 0 || removedNodeIds.length > 0) {
      deltas.geometry = {};
      if (created.length > 0) deltas.geometry.created = created;
      if (removedNodeIds.length > 0) deltas.geometry.removed = removedNodeIds;
    }
    if (moved.length > 0) deltas.spatial = { moved: moved };
    return {
      id: recordId,
      project_id: projectId,
      timeline_id: timelineId,
      predecessors: [predecessor],
      timestamp: isoNow(),
      transaction: { kind: "atomic", label: label },
      deltas: deltas,
      provenance: { actor: "illustrator-user", tool: "illustrator" },
      status: "confirmed",
    };
  }

  function buildLabel(moves, creates, removed) {
    if (moves.length === 1 && creates.length === 0 && removed.length === 0) {
      return "Move: " + moves[0].label;
    }
    if (creates.length === 1 && moves.length === 0 && removed.length === 0) {
      return "Create: " + creates[0].label;
    }
    if (removed.length === 1 && moves.length === 0 && creates.length === 0) return "Delete path";
    var parts = [];
    if (moves.length) parts.push("move " + moves.length);
    if (creates.length) parts.push("create " + creates.length);
    if (removed.length) parts.push("remove " + removed.length);
    return "Edit (" + parts.join(", ") + ")";
  }

  function linkVault(vaultId, title) {
    if (!esiConfig || !esiConfig.appUrl || !esiConfig.accessToken) return Promise.resolve(null);
    return fetch(esiConfig.appUrl.replace(/\/+$/, "") + "/api/ooo/projects/link", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + esiConfig.accessToken,
        "Content-Type": "application/json",
      },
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

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return iso;
    }
  }

  function renderHistory(entries) {
    var list = $("history");
    if (!list) return;
    list.innerHTML = "";
    entries
      .slice()
      .reverse()
      .forEach(function (entry) {
        var li = document.createElement("li");
        if (entry.record_id === selectedRecordId) li.classList.add("selected");
        var time = document.createElement("div");
        time.className = "row-time";
        time.textContent = formatTime(entry.timestamp);
        var label = document.createElement("div");
        label.className = "row-label";
        label.textContent = entry.label || entry.record_id;
        li.appendChild(time);
        li.appendChild(label);
        li.addEventListener("click", function () {
          selectedRecordId = entry.record_id;
          renderHistory(entries);
          updateButtons();
        });
        list.appendChild(li);
      });
  }

  function updateButtons() {
    var landBtn = $("btn-land");
    var latestBtn = $("btn-latest");
    var connected = Boolean(state.projectId);
    if (landBtn) landBtn.disabled = !connected || !selectedRecordId || !state.landEnabled;
    if (latestBtn) latestBtn.disabled = !connected || !state.timelineHead || !state.landEnabled;
  }

  function startCapture() {
    stopCapture();
    captureTimer = setInterval(function () {
      pollOnce().catch(function () {});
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
      if (paths.error) return;
      var chain = Promise.resolve();
      paths.forEach(function (p) {
        chain = chain.then(function () {
          var oooMatrix = illustratorMatrixToOoo(p.matrix);
          return oooClient.resolveNode(state.projectId, nativeRef(p.uuid)).then(function (resolved) {
            tracked[p.uuid] = {
              uuid: p.uuid,
              label: p.label,
              matrix: oooMatrix,
              nodeId: resolved.node_id,
            };
          });
        });
      });
      return chain;
    });
  }

  function pollOnce() {
    if (captureSubmitting || !oooClient || !state.projectId || state.suppressCapture) {
      return Promise.resolve();
    }
    if (!state.timelineHead) return Promise.resolve();
    return evalHostNoArgs("echoListPaths")
      .then(function (raw) {
        var paths = JSON.parse(raw);
        if (paths.error) return;
        var seen = {};
        var moves = [];
        var creates = [];
        var removed = [];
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
              kind: "PathItem",
              geometricClass: "curve",
            });
            return;
          }
          if (!matricesEqual(t.matrix, oooMatrix)) {
            moves.push({
              nodeId: t.nodeId,
              oldMatrix: t.matrix,
              newMatrix: oooMatrix,
              label: t.label,
            });
            t.matrix = oooMatrix;
          }
        });
        Object.keys(tracked).forEach(function (uuid) {
          if (!seen[uuid]) {
            removed.push(tracked[uuid].nodeId);
            removedUuids.push(uuid);
          }
        });
        if (moves.length === 0 && creates.length === 0 && removed.length === 0) return;
        captureSubmitting = true;
        var createChain = Promise.resolve();
        creates.forEach(function (c) {
          createChain = createChain.then(function () {
            return oooClient.resolveNode(state.projectId, nativeRef(c.uuid)).then(function (resolved) {
              c.nodeId = resolved.node_id;
              tracked[c.uuid] = {
                uuid: c.uuid,
                label: c.label,
                matrix: c.matrix,
                nodeId: resolved.node_id,
              };
            });
          });
        });
        return createChain.then(function () {
          var recordId = mintRecordId();
          var label = buildLabel(moves, creates, removed);
          var record = spatialBatch(
            state.projectId,
            recordId,
            state.timelineHead,
            moves,
            creates,
            removed,
            label,
          );
          return oooClient.submitRecord(state.projectId, record).then(function (submitted) {
            state.timelineHead = submitted.timeline_head || submitted.record_id || recordId;
            removedUuids.forEach(function (uuid) {
              delete tracked[uuid];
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
      setStatus("Not connected - save your .ai file, then click Connect.");
      renderHistory([]);
      updateButtons();
      return Promise.resolve();
    }
    return oooClient
      .getHistory(state.projectId, timelineId)
      .then(function (history) {
        state.timelineHead = history.timeline_head || state.timelineHead;
        setStatus(
          "Connected - " +
            history.entries.length +
            " moment(s), head " +
            (state.timelineHead || "-"),
        );
        renderHistory(history.entries || []);
        updateButtons();
      })
      .catch(function (err) {
        setStatus(err.message || String(err));
      });
  }

  function landAt(recordId) {
    if (!oooClient || !state.projectId) {
      return Promise.resolve({ ok: false, message: "Not connected." });
    }
    state.suppressCapture = true;
    return oooClient
      .pullConfiguration(state.projectId, recordId, "illustrator", timelineId)
      .then(function (pull) {
        var entities = (pull.configuration.entities || []).filter(function (e) {
          return !e.removed;
        });
        var byNode = {};
        entities.forEach(function (e) {
          byNode[e.node_id] = e;
        });
        var assignments = [];
        Object.keys(pull.node_map || {}).forEach(function (ref) {
          var nodeId = pull.node_map[ref];
          var entity = byNode[nodeId];
          if (!entity || !entity.transform || !entity.transform.matrix) return;
          var prefix = "illustrator:";
          if (ref.indexOf(prefix) !== 0) return;
          assignments.push({
            uuid: ref.slice(prefix.length),
            matrix: oooMatrixToIllustrator(entity.transform.matrix),
          });
        });
        return evalHost("echoApplyMatrices", [JSON.stringify({ assignments: assignments })]).then(
          function (raw) {
            var result = JSON.parse(raw);
            if (result.error) throw new Error(result.error);
            assignments.forEach(function (a) {
              if (tracked[a.uuid]) {
                tracked[a.uuid].matrix = illustratorMatrixToOoo(a.matrix);
              }
            });
            return {
              ok: true,
              message:
                "Landed @ " +
                recordId +
                " - " +
                result.applied +
                " path(s) updated, " +
                result.skipped +
                " skipped.",
            };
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

  function connectDocument() {
    return ensureEsiSession()
      .then(function () {
        return evalHostNoArgs("echoGetDocInfo");
      })
      .then(function (raw) {
        var doc = JSON.parse(raw);
        if (doc.error === "no_doc") throw new Error("Open a document first.");
        if (!doc.saved || !doc.path) throw new Error("Save the document first (.ai file required).");
        state.connectedDocumentPath = doc.path;
        var projectId = null;
        var anchorEndpoint = null;
        return evalHost("echoReadAnchor", doc.path).then(function (anchorJson) {
          if (anchorJson) {
            var anchor = parseAnchor(anchorJson);
            if (anchor && anchor.vault_id) {
              projectId = anchor.vault_id;
              anchorEndpoint = anchor.ooo_endpoint;
            }
          }
          if (anchorEndpoint) {
            oooClient.setBaseAddress(anchorEndpoint);
            return ensureEsiSession().then(function () {
              return { doc: doc, projectId: projectId };
            });
          }
          return { doc: doc, projectId: projectId };
        });
      })
      .then(function (ctx) {
        var doc = ctx.doc;
        var projectId = ctx.projectId;
        var chain = Promise.resolve(projectId);
        if (!projectId) {
          var title = doc.name.replace(/\.[^.]+$/, "") || "Illustrator vault";
          chain = oooClient.createProject(title).then(function (created) {
            return created.project_id;
          });
        }
        return chain.then(function (pid) {
          state.projectId = pid;
          tracked = {};
          return oooClient.getHistory(pid, timelineId).then(function (history) {
            var head =
              history.timeline_head ||
              (history.entries.length > 0
                ? history.entries[history.entries.length - 1].record_id
                : null);
            if (!head) {
              var genesisId = mintRecordId();
              return oooClient.submitRecord(pid, bootstrapRecord(pid, genesisId)).then(function (submitted) {
                head = submitted.timeline_head || genesisId;
                state.genesisRecordId = genesisId;
                state.timelineHead = head;
                return { pid: pid, doc: doc, head: head };
              });
            }
            state.timelineHead = head;
            state.genesisRecordId = history.entries.length > 0 ? history.entries[0].record_id : head;
            return { pid: pid, doc: doc, head: head };
          });
        });
      })
      .then(function (ctx) {
        return baselinePaths().then(function () {
          return linkVault(ctx.pid, ctx.doc.name).then(function (link) {
            var anchor = {
              vault_id: ctx.pid,
              ooo_endpoint: oooClient.baseUrl,
              protocol: PROTOCOL,
              engine_profile_id: ENGINE_PROFILE,
              esi_project_url: link && link.esi_project_url ? link.esi_project_url : null,
              host_path: state.connectedDocumentPath,
              last_synced_record_id: ctx.head,
            };
            return evalHost("echoWriteAnchor", [
              state.connectedDocumentPath,
              JSON.stringify(anchor, null, 2),
            ]);
          });
        });
      })
      .then(function () {
        startCapture();
        return state.projectId;
      });
  }

  function onConnect() {
    var btn = $("btn-connect");
    if (btn) btn.disabled = true;
    connectDocument()
      .then(function (projectId) {
        setStatus("Connected to " + projectId);
        return refreshHistory();
      })
      .catch(function (err) {
        setStatus(err.message || String(err));
      })
      .then(function () {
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
        if (!doc.saved || !doc.path) return false;
        return evalHost("echoReadAnchor", doc.path).then(function (anchorJson) {
          if (!anchorJson) return false;
          var anchor = parseAnchor(anchorJson);
          if (!anchor || !anchor.vault_id) return false;
          if (anchor.ooo_endpoint) oooClient.setBaseAddress(anchor.ooo_endpoint);
          state.projectId = anchor.vault_id;
          state.connectedDocumentPath = doc.path;
          return ensureEsiSession()
            .then(function () {
              return oooClient.getHistory(anchor.vault_id, timelineId);
            })
            .then(function (history) {
              state.timelineHead = history.timeline_head || null;
              state.genesisRecordId =
                history.entries.length > 0 ? history.entries[0].record_id : state.timelineHead;
              return baselinePaths();
            })
            .then(function () {
              startCapture();
              return true;
            });
        });
      })
      .catch(function () {
        return false;
      });
  }

  $("btn-connect").addEventListener("click", onConnect);
  $("btn-refresh").addEventListener("click", function () {
    refreshHistory();
  });
  $("btn-land").addEventListener("click", function () {
    if (!selectedRecordId) return;
    var btn = $("btn-land");
    if (btn) btn.disabled = true;
    landAt(selectedRecordId)
      .then(function (result) {
        setStatus(result.message);
      })
      .finally(function () {
        updateButtons();
      });
  });
  $("btn-latest").addEventListener("click", function () {
    if (!state.timelineHead) return;
    var btn = $("btn-latest");
    if (btn) btn.disabled = true;
    landAt(state.timelineHead)
      .then(function (result) {
        setStatus(result.message);
        if (result.ok) {
          selectedRecordId = state.timelineHead;
          refreshHistory();
        }
      })
      .finally(function () {
        updateButtons();
      });
  });

  tryAutoConnect().then(function (ok) {
    if (ok) {
      setStatus("Auto-connected from vault anchor.");
      refreshHistory();
    } else {
      setStatus("Save your .ai file, then click Connect. Window > Extensions > OOO History");
      updateButtons();
    }
  });
})();
