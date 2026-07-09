/* global CSInterface */
(function () {
  var cs = new CSInterface();
  var ENGINE_PROFILE = "OOO-ECHO-r1";
  var PROTOCOL = "ooo-vault-anchor-v1";
  var timelineId = "tl_main";
  var selectedRecordId = null;
  var state = {
    projectId: null,
    timelineHead: null,
    genesisRecordId: null,
    connectedDocumentPath: null,
    landEnabled: false,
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
    return new Promise(function (resolve, reject) {
      cs.evalScript(fn + "()", function (result) {
        if (result === "EvalScript error.") {
          reject(new Error("ExtendScript error"));
          return;
        }
        resolve(result);
      });
    });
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

  var oooClient = null;
  var esiConfig = null;

  function loadEsiConfig() {
    return evalHostNoArgs("echoReadEsiConfig").then(function (raw) {
      if (!raw || raw.indexOf("error") === 0) throw new Error("Run Echo Setup first (/echo).");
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
      }).then(function (res) {
        if (res.status === 401) {
          throw new Error("Esi session expired - sign in again at /echo");
        }
        if (!res.ok) throw new Error("Esi session failed (" + res.status + ")");
        return res.json();
      }).then(function (session) {
        if (!session.ready) {
          throw new Error("Esi subscription not active - check /billing");
        }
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
    if (crypto && crypto.randomUUID) return "rec_" + crypto.randomUUID().replace(/-/g, "");
    return "rec_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function bootstrapRecord(projectId, recordId) {
    return {
      record_id: recordId,
      timeline_id: timelineId,
      label: "Genesis",
      provenance: { tool: "illustrator", action: "bootstrap" },
      deltas: [],
      parent_record_id: null,
    };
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
    }).then(function (res) {
      if (!res.ok) return null;
      return res.json();
    }).catch(function () {
      return null;
    });
  }

  function parseAnchor(json, docPath) {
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
    var reversed = entries.slice().reverse();
    reversed.forEach(function (entry) {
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

  function refreshHistory() {
    if (!oooClient || !state.projectId) {
      setStatus("Not connected - save your .ai file, then click Connect.");
      renderHistory([]);
      updateButtons();
      return Promise.resolve();
    }
    return oooClient.getHistory(state.projectId, timelineId).then(function (history) {
      state.timelineHead = history.timeline_head || state.timelineHead;
      setStatus(
        "Connected - " + history.entries.length + " moment(s), head " + (state.timelineHead || "-")
      );
      renderHistory(history.entries || []);
      updateButtons();
    }).catch(function (err) {
      setStatus(err.message || String(err));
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
            var anchor = parseAnchor(anchorJson, doc.path);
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
          return oooClient.getHistory(pid, timelineId).then(function (history) {
            var head =
              history.timeline_head ||
              (history.entries.length > 0
                ? history.entries[history.entries.length - 1].record_id
                : null);
            if (!head) {
              var genesisId = mintRecordId();
              return oooClient
                .submitRecord(pid, bootstrapRecord(pid, genesisId))
                .then(function (submitted) {
                  head = submitted.timeline_head;
                  state.genesisRecordId = genesisId;
                  state.timelineHead = head;
                  return { pid: pid, doc: doc, head: head };
                });
            }
            state.timelineHead = head;
            state.genesisRecordId =
              history.entries.length > 0 ? history.entries[0].record_id : head;
            return { pid: pid, doc: doc, head: head };
          });
        });
      })
      .then(function (ctx) {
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
          return evalHost("echoWriteAnchor", [state.connectedDocumentPath, JSON.stringify(anchor, null, 2)]);
        });
      })
      .then(function () {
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
          var anchor = parseAnchor(anchorJson, doc.path);
          if (!anchor || !anchor.vault_id) return false;
          if (anchor.ooo_endpoint) oooClient.setBaseAddress(anchor.ooo_endpoint);
          state.projectId = anchor.vault_id;
          state.connectedDocumentPath = doc.path;
          return ensureEsiSession().then(function () {
            return oooClient.getHistory(anchor.vault_id, timelineId).then(function (history) {
              state.timelineHead = history.timeline_head || null;
              state.genesisRecordId =
                history.entries.length > 0 ? history.entries[0].record_id : state.timelineHead;
              return true;
            });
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
    setStatus("Land on Illustrator is coming in the next CEP update.");
  });
  $("btn-latest").addEventListener("click", function () {
    setStatus("Land latest is coming in the next CEP update.");
  });

  tryAutoConnect().then(function (ok) {
    if (ok) {
      setStatus("Auto-connected from vault anchor.");
      refreshHistory();
    } else {
      setStatus("Save your .ai file, then click Connect. Panel: Window > Extensions > OOO History");
      updateButtons();
    }
  });
})();
