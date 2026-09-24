/**
 * Dood HTTP transport for CEP panels.
 *
 * Why: a CEP panel runs from a file:// origin. Browser fetch() from that origin
 * to Esi (tryesi.com) is a cross-origin request with custom headers, and Esi
 * does not (and should not) answer CORS preflights for the whole API surface.
 * Every Connect therefore failed with "Failed to fetch" before it reached
 * /api/ooo/session. Node is enabled in this panel (--enable-nodejs), so we use
 * Node https/http, which has no same-origin policy, and fall back to fetch()
 * only when Node is unavailable (UXP / browser preview).
 */
(function (root) {
  "use strict";

  var DEFAULT_TIMEOUT_MS = 30000;

  function nodeRequire(name) {
    try {
      if (typeof require === "function") return require(name);
    } catch (e0) {}
    try {
      if (root.cep_node && typeof root.cep_node.require === "function") return root.cep_node.require(name);
    } catch (e1) {}
    return null;
  }

  function hasNode() {
    return Boolean(nodeRequire("https"));
  }

  function parseJsonSafe(text) {
    if (typeof text !== "string" || !text.trim()) return null;
    try {
      return JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch (e) {
      return null;
    }
  }

  function transportError(message, cause) {
    var err = new Error(message);
    err.transport = true;
    if (cause) err.cause = cause;
    return err;
  }

  function requestViaNode(url, init) {
    var https = nodeRequire("https");
    var http = nodeRequire("http");
    var URLCtor = root.URL || nodeRequire("url").URL;
    return new Promise(function (resolve, reject) {
      var parsed;
      try {
        parsed = new URLCtor(url);
      } catch (e) {
        reject(transportError("Bad URL: " + url));
        return;
      }
      var mod = parsed.protocol === "http:" ? http : https;
      // Buffer bodies go raw (tip .ai backup PUT). Everything else is text.
      var isBinary = typeof Buffer !== "undefined" && Buffer.isBuffer(init.body);
      var body = init.body == null ? null : isBinary ? init.body : String(init.body);
      var headers = {};
      Object.keys(init.headers || {}).forEach(function (k) {
        if (init.headers[k] != null) headers[k] = String(init.headers[k]);
      });
      if (body != null && !headers["Content-Length"] && !headers["content-length"]) {
        headers["Content-Length"] = isBinary ? body.length : Buffer.byteLength(body, "utf8");
      }
      if (!headers["User-Agent"] && !headers["user-agent"]) headers["User-Agent"] = "Dood-Illustrator-CEP";
      var req = mod.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === "http:" ? 80 : 443),
          path: parsed.pathname + parsed.search,
          method: init.method || "GET",
          headers: headers,
        },
        function (res) {
          var chunks = [];
          res.on("data", function (c) {
            chunks.push(c);
          });
          res.on("end", function () {
            var text = Buffer.concat(chunks).toString("utf8");
            resolve({
              status: res.statusCode || 0,
              ok: res.statusCode >= 200 && res.statusCode < 300,
              text: text,
              json: parseJsonSafe(text),
              headers: res.headers || {},
            });
          });
        },
      );
      req.setTimeout(init.timeoutMs || DEFAULT_TIMEOUT_MS, function () {
        req.destroy(transportError("Request timed out: " + parsed.hostname));
      });
      req.on("error", function (err) {
        reject(transportError("Network: " + (err && err.message ? err.message : String(err)), err));
      });
      if (body != null) req.write(body);
      req.end();
    });
  }

  function requestViaFetch(url, init) {
    if (typeof fetch !== "function") {
      return Promise.reject(transportError("No HTTP transport available"));
    }
    return fetch(url, {
      method: init.method || "GET",
      headers: init.headers || {},
      body: init.body == null ? undefined : init.body,
    })
      .then(function (res) {
        return res.text().then(function (text) {
          var hdrs = {};
          try {
            res.headers.forEach(function (v, k) {
              hdrs[k] = v;
            });
          } catch (e) {}
          return { status: res.status, ok: res.ok, text: text, json: parseJsonSafe(text), headers: hdrs };
        });
      })
      .catch(function (err) {
        throw transportError("Network: " + (err && err.message ? err.message : String(err)), err);
      });
  }

  /**
   * request(url, { method, headers, body, timeoutMs }) -> Promise<{status, ok, text, json, headers}>
   * Never rejects on HTTP status; rejects only on transport failure (err.transport = true).
   */
  function request(url, init) {
    init = init || {};
    if (hasNode()) return requestViaNode(url, init);
    return requestViaFetch(url, init);
  }

  /** JSON convenience: resolves body JSON on 2xx, rejects Error("HTTP 4xx: body") otherwise. */
  function requestJson(url, init) {
    return request(url, init).then(function (res) {
      if (!res.ok) {
        var detail = "";
        if (res.json && (res.json.message || res.json.error)) {
          detail = String(res.json.message || res.json.error);
        } else if (res.text) {
          detail = res.text.slice(0, 200);
        }
        var err = new Error("HTTP " + res.status + (detail ? ": " + detail : ""));
        err.status = res.status;
        err.body = res.json;
        throw err;
      }
      return res.json;
    });
  }

  function isTransportError(err) {
    if (!err) return false;
    if (err.transport) return true;
    var msg = err.message ? err.message : String(err);
    return /failed to fetch|network|ECONNREFUSED|ENOTFOUND|ECONNRESET|ETIMEDOUT|timed out|timeout|502|503|504|unreachable/i.test(msg);
  }

  var api = {
    request: request,
    requestJson: requestJson,
    hasNode: hasNode,
    isTransportError: isTransportError,
    parseJsonSafe: parseJsonSafe,
    _nodeRequire: nodeRequire,
  };

  root.DoodHttp = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
