/**
 * Doud in the Illustrator Dood panel: the voice and visual side of Dood.
 * Stays invisible unless ~/.esi/hey-dood.json says unlock true or buddy "voice".
 * Voice build runs a mic check once (Doud repeats what it heard), then listens. Quiet build never mounts.
 * Named commands click the panel's own buttons (same path as your finger).
 * Seal never Lands. Land runs only when you said land and the Land button is live.
 * Lessons never call the host to edit paths.
 */
(function () {
  "use strict";
  if (typeof HeyDoodCoach === "undefined") return;

  var listening = false;
  var micTesting = false;
  var pttHolding = false;
  var pttStream = null;
  var pttCtx = null;
  var pttProc = null;
  var pttChunks = [];
  var recognition = null;
  var voiceBuild = false;
  var sketchNote = "";
  var userStrokes = [];
  var undoStack = [];
  var suggestStroke = [];
  var strokeClass = "";
  var ideaWaiting = false;
  var sketchTool = "pen";
  var sketchWidth = 4;
  var sketchDrag = null;
  var lastDoing = "";

  function readPttConfig() {
    var def = {
      enabled: true,
      continuousListen: false,
      chord: "Ctrl+Shift+Space",
      fallbackChords: ["Ctrl+Alt+Space", "Ctrl+Shift+D"],
    };
    try {
      var raw = homeUnlockText();
      if (typeof HeyDoodPttChord !== "undefined" && HeyDoodPttChord.readSettings) {
        var read = HeyDoodPttChord.readSettings(raw);
        if (read.migrated && read.json) writeHeyDoodJson(read.json);
        return read;
      }
      return def;
    } catch (e) {
      return def;
    }
  }

  var disposePttChord = null;

  function micOk() {
    return HeyDoodCoach.readMicOk(homeUnlockText());
  }

  function setMicOk() {
    if (micOk()) return;
    writeHeyDoodJson(HeyDoodCoach.mergeMicOkJson(homeUnlockText()));
  }

  var WHISPER_SMALL = "ggml-small.bin";
  var WHISPER_BASE = "ggml-base.en.bin";
  var WHISPER_TINY = "ggml-tiny.en.bin";
  var WHISPER_SMALL_URL =
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin";
  var WHISPER_PORT = 18765;
  var WHISPER_BASE_URL =
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin";
  var WHISPER_TINY_URL =
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin";
  var WHISPER_BIN_URL =
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.6/whisper-bin-x64.zip";
  var WHISPER_PROMPT =
    "Hey Doud, Doud, dude, Connect, Seal, Land, vault, sheet, moment, Extrude, Move, curve, surface, mesh, gumball, History panel, Rhino, Illustrator.";

  function whisperHome() {
    var path = require("path");
    var os = require("os");
    return path.join(os.homedir(), ".esi", "whisper");
  }

  function modelReady(fs, file) {
    try {
      return fs.existsSync(file) && fs.statSync(file).size > 1000000;
    } catch (e) {
      return false;
    }
  }

  function pickWhisperModel(home, fs) {
    var path = require("path");
    var name = HeyDoodCoach.pickEarModel(
      modelReady(fs, path.join(home, WHISPER_SMALL)),
      modelReady(fs, path.join(home, WHISPER_BASE)),
      modelReady(fs, path.join(home, WHISPER_TINY)),
    );
    return name ? path.join(home, name) : null;
  }

  function whisperPaths() {
    try {
      var path = require("path");
      var fs = require("fs");
      var home = whisperHome();
      var exe = path.join(home, "whisper-cli.exe");
      var model = pickWhisperModel(home, fs);
      return { exe: exe, model: model, home: home, ok: fs.existsSync(exe) && !!model };
    } catch (e) {
      return { ok: false };
    }
  }

  function whisperCliArgs(model, wavFile) {
    return ["-m", model, "-f", wavFile, "-nt", "-np", "-l", "en", "--prompt", WHISPER_PROMPT];
  }

  var whisperServerProc = null;
  var whisperServerModel = "";

  function stopWhisperServer() {
    if (!whisperServerProc) return;
    try { whisperServerProc.kill(); } catch (e) {}
    whisperServerProc = null;
    whisperServerModel = "";
  }

  function whisperHealthy(done) {
    try {
      var http = require("http");
      var req = http.get(
        { host: "127.0.0.1", port: WHISPER_PORT, path: "/health", timeout: 800 },
        function (res) {
          var buf = "";
          res.on("data", function (c) { buf += c; });
          res.on("end", function () { done(String(buf).indexOf("ok") >= 0); });
        },
      );
      req.on("error", function () { done(false); });
      req.on("timeout", function () { try { req.destroy(); } catch (e) {} done(false); });
    } catch (e) {
      done(false);
    }
  }

  function warmWhisperServer(modelPath, cb) {
    whisperHealthy(function (ok) {
      if (ok && whisperServerModel === modelPath) {
        cb(true);
        return;
      }
      try {
        var fs = require("fs");
        var path = require("path");
        var cp = require("child_process");
        var serverExe = path.join(whisperHome(), "whisper-server.exe");
        if (!fs.existsSync(serverExe)) {
          cb(false);
          return;
        }
        stopWhisperServer();
        whisperServerProc = cp.spawn(
          serverExe,
          ["-m", modelPath, "-l", "en", "-nt", "--no-context", "--host", "127.0.0.1", "--port", String(WHISPER_PORT), "--prompt", WHISPER_PROMPT],
          { windowsHide: true, stdio: "ignore" },
        );
        whisperServerModel = modelPath;
      } catch (e) {
        cb(false);
        return;
      }
      var tries = 0;
      function poll() {
        whisperHealthy(function (up) {
          if (up) { cb(true); return; }
          tries += 1;
          if (tries > 40) { cb(false); return; }
          setTimeout(poll, 250);
        });
      }
      setTimeout(poll, 200);
    });
  }

  function postInference(wavFile, cb) {
    try {
      var http = require("http");
      var fs = require("fs");
      var boundary = "----doudwhisper";
      var head = Buffer.from(
        "--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"speech.wav\"\r\nContent-Type: audio/wav\r\n\r\n",
      );
      var tail = Buffer.from(
        "\r\n--" + boundary + "\r\nContent-Disposition: form-data; name=\"response_format\"\r\n\r\njson\r\n" +
        "--" + boundary + "\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\nen\r\n" +
        "--" + boundary + "\r\nContent-Disposition: form-data; name=\"prompt\"\r\n\r\n" + WHISPER_PROMPT + "\r\n" +
        "--" + boundary + "--\r\n",
      );
      var audio = fs.readFileSync(wavFile);
      var body = Buffer.concat([head, audio, tail]);
      var req = http.request(
        {
          host: "127.0.0.1",
          port: WHISPER_PORT,
          path: "/inference",
          method: "POST",
          headers: {
            "Content-Type": "multipart/form-data; boundary=" + boundary,
            "Content-Length": body.length,
          },
          timeout: 20000,
        },
        function (res) {
          var chunks = [];
          res.on("data", function (c) { chunks.push(c); });
          res.on("end", function () {
            try {
              var json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
              cb(null, json && json.text ? String(json.text).trim() : "");
            } catch (e) {
              cb(e, "");
            }
          });
        },
      );
      req.on("error", function (err) { cb(err, ""); });
      req.on("timeout", function () { try { req.destroy(); } catch (e) {} cb(new Error("timeout"), ""); });
      req.write(body);
      req.end();
    } catch (e) {
      cb(e, "");
    }
  }

  function transcribeWav(model, wavFile, cb) {
    warmWhisperServer(model, function (up) {
      function runCli() {
        try {
          var cp = require("child_process");
          var w = whisperPaths();
          cp.execFile(w.exe, whisperCliArgs(model, wavFile), { timeout: 20000 }, function (err, stdout) {
            cb(err, stdout ? String(stdout).trim() : "");
          });
        } catch (e) {
          cb(e, "");
        }
      }
      if (!up) {
        runCli();
        return;
      }
      postInference(wavFile, function (err, text) {
        if (!err && text) cb(null, text);
        else runCli();
      });
    });
  }

  function downloadFile(url, dest, done) {
    try {
      var https = require("https");
      var fs = require("fs");
      var file = fs.createWriteStream(dest + ".partial");
      https
        .get(url, function (res) {
          if (res.statusCode === 301 || res.statusCode === 302) {
            var next = res.headers.location;
            if (next) return downloadFile(next, dest, done);
          }
          res.pipe(file);
          file.on("finish", function () {
            file.close(function () {
              try {
                if (fs.existsSync(dest)) fs.unlinkSync(dest);
                fs.renameSync(dest + ".partial", dest);
                done(null);
              } catch (e) {
                done(e);
              }
            });
          });
        })
        .on("error", function (err) {
          done(err);
        });
    } catch (e) {
      done(e);
    }
  }

  function queueSmallEar() {
    try {
      var fs = require("fs");
      var path = require("path");
      var dest = path.join(whisperHome(), WHISPER_SMALL);
      if (modelReady(fs, dest)) return;
      if (window.__doudSmallEar) return;
      window.__doudSmallEar = true;
      say("Doud is downloading a clearer ear for more accents. This happens once on this PC.");
      downloadFile(WHISPER_SMALL_URL, dest, function () {
        window.__doudSmallEar = false;
      });
    } catch (e) {}
  }

  function ensureWhisper(onDone) {
    var w = whisperPaths();
    if (w.ok) {
      queueSmallEar();
      if (onDone) onDone(true);
      return;
    }
    try {
      var path = require("path");
      var fs = require("fs");
      var home = whisperHome();
      fs.mkdirSync(home, { recursive: true });
      var pending = 0;
      var failed = false;
      function tick(err) {
        if (err) failed = true;
        pending -= 1;
        if (pending > 0) return;
        var ready = whisperPaths().ok;
        if (ready) queueSmallEar();
        if (onDone) onDone(ready && !failed);
      }
      if (!fs.existsSync(path.join(home, WHISPER_BASE))) {
        pending += 1;
        say("Doud is downloading Whisper base.en. This happens once on this PC.");
        downloadFile(WHISPER_BASE_URL, path.join(home, WHISPER_BASE), tick);
      }
      if (!fs.existsSync(path.join(home, WHISPER_TINY))) {
        pending += 1;
        downloadFile(WHISPER_TINY_URL, path.join(home, WHISPER_TINY), tick);
      }
      if (!fs.existsSync(path.join(home, "whisper-cli.exe"))) {
        pending += 1;
        var zipPath = path.join(home, "whisper-bin.zip");
        downloadFile(WHISPER_BIN_URL, zipPath, function (err) {
          if (err) {
            tick(err);
            return;
          }
          try {
            var cp = require("child_process");
            var cmd =
              'powershell -NoProfile -Command "Expand-Archive -Force -LiteralPath \'' +
              zipPath.replace(/'/g, "''") +
              "' -DestinationPath '" +
              home.replace(/'/g, "''") +
              "'\"";
            cp.exec(cmd, { timeout: 120000 }, function (execErr) {
              try {
                fs.unlinkSync(zipPath);
              } catch (e2) {}
              tick(execErr);
            });
          } catch (e3) {
            tick(e3);
          }
        });
      }
      if (pending === 0) {
        if (onDone) onDone(whisperPaths().ok);
      }
    } catch (e) {
      if (onDone) onDone(false);
    }
  }

  function heyDoodFile() {
    try {
      var path = require("path");
      var os = require("os");
      return path.join(os.homedir(), ".esi", "hey-dood.json");
    } catch (e) {
      return "";
    }
  }

  function homeUnlockText() {
    try {
      var fs = require("fs");
      var file = heyDoodFile();
      if (!file || !fs.existsSync(file)) return "";
      return fs.readFileSync(file, "utf8");
    } catch (e) {
      return "";
    }
  }

  function heyDoodHowToFile() {
    try {
      var path = require("path");
      var os = require("os");
      return path.join(os.homedir(), ".esi", "hey-dood-howto.json");
    } catch (e) {
      return "";
    }
  }

  function readHowToText() {
    try {
      var fs = require("fs");
      var file = heyDoodHowToFile();
      if (!file || !fs.existsSync(file)) return "";
      return fs.readFileSync(file, "utf8");
    } catch (e) {
      return "";
    }
  }

  function writeHowToText(text) {
    try {
      var fs = require("fs");
      var path = require("path");
      var os = require("os");
      var dir = path.join(os.homedir(), ".esi");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(heyDoodHowToFile(), text, "utf8");
    } catch (e) {}
  }

  function showHowToTurn(turn, name) {
    if (!turn || !turn.lesson) return;
    writeHowToText(HeyDoodCoach.writeHowTo(turn.note));
    var lesson = turn.lesson;
    lesson.speak = HeyDoodCoach.address(lesson.speak, name);
    lesson.executes_geometry = false;
    showLesson(lesson);
  }

  function writeHeyDoodJson(text) {
    try {
      var fs = require("fs");
      var path = require("path");
      var os = require("os");
      var dir = path.join(os.homedir(), ".esi");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(heyDoodFile(), text, "utf8");
    } catch (e) {}
  }

  function pickAmericanVoice() {
    var voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    function enUs(v) {
      return v && String(v.lang || "").toLowerCase().indexOf("en-us") === 0;
    }
    function nameHas(v, bit) {
      return v.name && v.name.toLowerCase().indexOf(bit) >= 0;
    }
    var i;
    for (i = 0; i < voices.length; i++) {
      if (enUs(voices[i]) && nameHas(voices[i], "natural")) return voices[i];
    }
    for (i = 0; i < voices.length; i++) {
      if (enUs(voices[i]) && (nameHas(voices[i], "jenny") || nameHas(voices[i], "aria") || nameHas(voices[i], "zira"))) {
        return voices[i];
      }
    }
    for (i = 0; i < voices.length; i++) {
      if (enUs(voices[i])) return voices[i];
    }
    return null;
  }

  var neuralAudio = null;

  function speakBrowser(text) {
    try {
      var spoken = HeyDoodCoach.pronounceForSpeech ? HeyDoodCoach.pronounceForSpeech(text) : text;
      if (!window.speechSynthesis || !spoken) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(spoken);
      u.lang = "en-US";
      u.rate = 0.92;
      u.pitch = 1;
      var voice = pickAmericanVoice();
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function speakNeural(text) {
    var cfg = readEsiConfig();
    if (!cfg || !cfg.appUrl || !text) return Promise.resolve(false);
    var headers = { "Content-Type": "application/json" };
    if (cfg.accessToken) headers.Authorization = "Bearer " + String(cfg.accessToken).trim();
    if (cfg.deviceLeaseToken) headers["x-echo-device-lease"] = String(cfg.deviceLeaseToken).trim();
    var url = String(cfg.appUrl).replace(/\/+$/, "") + "/api/dood/speak";
    return fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ text: text }),
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.arrayBuffer();
      })
      .then(function (buf) {
        if (!buf || buf.byteLength < 48) return false;
        var blob = new Blob([buf], { type: "audio/wav" });
        var objectUrl = URL.createObjectURL(blob);
        var audio = new Audio(objectUrl);
        neuralAudio = audio;
        audio.onended = function () {
          URL.revokeObjectURL(objectUrl);
          if (neuralAudio === audio) neuralAudio = null;
        };
        return audio.play().then(function () { return true; }).catch(function () {
          URL.revokeObjectURL(objectUrl);
          return false;
        });
      })
      .catch(function () { return false; });
  }

  var speakGen = 0;

  function fetchNeuralWav(text) {
    var cfg = readEsiConfig();
    if (!cfg || !cfg.appUrl || !text) return Promise.resolve(null);
    var headers = { "Content-Type": "application/json" };
    if (cfg.accessToken) headers.Authorization = "Bearer " + String(cfg.accessToken).trim();
    if (cfg.deviceLeaseToken) headers["x-echo-device-lease"] = String(cfg.deviceLeaseToken).trim();
    var url = String(cfg.appUrl).replace(/\/+$/, "") + "/api/dood/speak";
    return fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ text: text }),
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.arrayBuffer();
      })
      .then(function (buf) {
        return buf && buf.byteLength >= 48 ? buf : null;
      })
      .catch(function () { return null; });
  }

  function playWavBuffer(buf) {
    return new Promise(function (resolve) {
      try {
        var blob = new Blob([buf], { type: "audio/wav" });
        var objectUrl = URL.createObjectURL(blob);
        var audio = new Audio(objectUrl);
        neuralAudio = audio;
        var done = false;
        function finish(ok) {
          if (done) return;
          done = true;
          try { URL.revokeObjectURL(objectUrl); } catch (e) {}
          if (neuralAudio === audio) neuralAudio = null;
          resolve(ok);
        }
        audio.onended = function () { finish(true); };
        audio.onerror = function () { finish(false); };
        audio.play().then(function () {}).catch(function () { finish(false); });
      } catch (e) {
        resolve(false);
      }
    });
  }

  function speak(text) {
    if (!text) return;
    var gen = ++speakGen;
    try { if (neuralAudio) { neuralAudio.pause(); neuralAudio = null; } } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    var parts = HeyDoodCoach.splitForSpeech ? HeyDoodCoach.splitForSpeech(text) : [text];
    if (!parts || !parts.length) parts = [text];
    var fetches = [];
    for (var i = 0; i < parts.length; i++) fetches.push(fetchNeuralWav(parts[i]));
    function playAt(index) {
      if (gen !== speakGen) return;
      fetches[index].then(function (buf) {
        if (gen !== speakGen) return;
        if (!buf) {
          if (index === 0) speakBrowser(text);
          return;
        }
        playWavBuffer(buf).then(function (ok) {
          if (gen !== speakGen) return;
          if (!ok) {
            if (index === 0) speakBrowser(text);
            return;
          }
          if (index + 1 < fetches.length) playAt(index + 1);
        });
      });
    }
    playAt(0);
  }

  function say(text) {
    var el = document.getElementById("hey-dood-say");
    var card = document.getElementById("hey-dood-card");
    if (card) card.classList.remove("hidden");
    if (el) el.textContent = text || "";
    var steps = document.getElementById("hey-dood-steps");
    if (steps) steps.textContent = "";
  }

  function showLesson(lesson) {
    var card = document.getElementById("hey-dood-card");
    var sayEl = document.getElementById("hey-dood-say");
    var steps = document.getElementById("hey-dood-steps");
    var mark = document.getElementById("hey-dood-mark");
    if (!card || !sayEl || !steps || !mark) return;
    card.classList.remove("hidden");
    sayEl.textContent = lesson.speak || "";
    var stepLines = (lesson.steps || []).slice(0, 1);
    if (lesson.next) stepLines.push("Next: " + lesson.next);
    steps.textContent = stepLines.join(" ");
    var kind = lesson.mark && lesson.mark.kind === "circle" ? "circle" : "arrow";
    var label = (lesson.mark && lesson.mark.label) || "Here";
    mark.setAttribute("data-kind", kind);
    mark.setAttribute("aria-label", label);
    mark.title = label;
    mark.style.display = "inline-block";
    window.clearTimeout(mark._doudHide);
    mark._doudHide = window.setTimeout(function () {
      mark.style.display = "none";
    }, 2000);
    speak(lesson.speak);
    suggestStroke = lesson.suggest && lesson.suggest.stroke ? lesson.suggest.stroke : [];
    drawSketch();
  }

  function fitGlass() {
    var glass = document.getElementById("hey-dood-glass");
    if (!glass) return null;
    var parent = glass.parentElement;
    var w = Math.max(160, Math.round((parent && parent.clientWidth) || 280));
    var h = 148;
    if (glass.width !== w || glass.height !== h) {
      glass.width = w;
      glass.height = h;
    }
    return glass;
  }

  function drawSketch() {
    var glass = fitGlass();
    if (!glass || !glass.getContext) return;
    var ctx = glass.getContext("2d");
    if (!ctx) return;
    var w = glass.width;
    var h = glass.height;
    ctx.clearRect(0, 0, w, h);
    var shown = userStrokes;
    var live = null;
    if (sketchDrag && sketchDrag.raw.length && sketchTool === "eraser" && HeyDoodCoach.eraseStrokes) {
      shown = rubbedNormalized(sketchDrag.raw, w, h);
    } else if (sketchDrag && sketchDrag.raw.length > 1) {
      live = sketchDrag.raw.map(function (p) { return { nx: p.x, ny: p.y }; });
      if (sketchTool === "pen" && HeyDoodCoach.streamline) live = HeyDoodCoach.streamline(live, 0.45);
      live = live.map(function (p) { return { nx: p.nx / w, ny: p.ny / h }; });
    }
    function poly(pts, color, width, ring) {
      if (!pts || pts.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = width || 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].nx * w, pts[0].ny * h);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].nx * w, pts[i].ny * h);
      ctx.stroke();
      if (!ring) return;
      var end = pts[pts.length - 1];
      ctx.beginPath();
      ctx.arc(end.nx * w, end.ny * h, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (var s = 0; s < shown.length; s++) {
      poly(shown[s].points, "#a1a1aa", shown[s].width || 2, shown[s].tool === "pointer");
    }
    if (live) poly(live, "#a1a1aa", sketchWidth, sketchTool === "pointer");
    poly(suggestStroke, "#2dd4bf", 2, false);
    if (sketchDrag && sketchTool === "eraser" && sketchDrag.raw.length > 1) {
      ctx.strokeStyle = "#a1a1aa";
      ctx.lineWidth = Math.max(10, sketchWidth * 2.5);
      ctx.beginPath();
      ctx.moveTo(sketchDrag.raw[0].x, sketchDrag.raw[0].y);
      for (var r = 1; r < sketchDrag.raw.length; r++) ctx.lineTo(sketchDrag.raw[r].x, sketchDrag.raw[r].y);
      ctx.stroke();
    }
  }

  function simplifyStroke(points, max) {
    if (points.length <= max) return points.slice();
    var kept = [points[0]];
    var step = (points.length - 1) / (max - 1);
    for (var i = 1; i < max - 1; i++) kept.push(points[Math.round(i * step)]);
    kept.push(points[points.length - 1]);
    return kept;
  }

  /* ---------------------------------------------------------- whose turn */

  function setTurn(yours) {
    var badge = document.getElementById("hey-doud-turn");
    if (!badge) return;
    badge.classList.toggle("hidden", !yours);
    document.body.classList.toggle("doud-your-turn", !!yours);
    if (!yours) {
      sketchNote = "";
      userStrokes = [];
      undoStack = [];
      suggestStroke = [];
      strokeClass = "";
      ideaWaiting = false;
      sketchTool = "pen";
      sketchWidth = 4;
      sketchDrag = null;
      paintToolButtons();
      drawSketch();
      return;
    }
    var options = document.getElementById("options-row");
    if (options) options.classList.remove("hidden");
    paintToolButtons();
    armSurface();
    drawSketch();
  }

  function takeSketch() {
    var note = sketchNote;
    sketchNote = "";
    return note;
  }

  function paintToolButtons() {
    var map = {
      "hey-dood-tool-pen": sketchTool === "pen",
      "hey-dood-tool-point": sketchTool === "pointer",
      "hey-dood-tool-erase": sketchTool === "eraser",
      "hey-dood-size-fine": sketchWidth === 2,
      "hey-dood-size-mid": sketchWidth === 4,
      "hey-dood-size-bold": sketchWidth === 8,
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.setAttribute("data-on", map[id] ? "1" : "0");
    });
    var undo = document.getElementById("hey-dood-tool-undo");
    if (undo) undo.disabled = undoStack.length === 0;
  }

  function cloneStrokes(list) {
    return (list || []).map(function (s) {
      return {
        points: (s.points || []).map(function (p) { return { nx: p.nx, ny: p.ny }; }),
        tool: s.tool || "pen",
        width: s.width || 2,
      };
    });
  }

  function inkKey(list) {
    return (list || []).map(function (s) {
      return (s.tool || "pen") + ":" + (s.points || []).map(function (p) {
        return p.nx.toFixed(2) + "," + p.ny.toFixed(2);
      }).join(" ");
    }).join("|");
  }

  function pushUndo() {
    undoStack.push(cloneStrokes(userStrokes));
    if (undoStack.length > 24) undoStack.shift();
    paintToolButtons();
  }

  function undoStroke() {
    if (!undoStack.length) return;
    undoStack.pop();
    userStrokes = undoStack.length ? cloneStrokes(undoStack[undoStack.length - 1]) : [];
    rebuildNote();
    paintToolButtons();
    drawSketch();
  }

  function formatPoints(points) {
    return (points || []).map(function (p) { return p.nx.toFixed(2) + "," + p.ny.toFixed(2); }).join(" ");
  }

  function rebuildNote() {
    if (!userStrokes.length) {
      sketchNote = "";
      strokeClass = "";
      return;
    }
    strokeClass = HeyDoodCoach.classifyTurn
      ? HeyDoodCoach.classifyTurn(userStrokes)
      : HeyDoodCoach.classifyStroke(userStrokes[userStrokes.length - 1].points, userStrokes[userStrokes.length - 1].tool);
    var cls = strokeClass || "none";
    if (userStrokes.length === 1) {
      sketchNote = "The user sketched a stroke. Points: " + formatPoints(userStrokes[0].points)
        + ". Class: " + cls
        + ". Sketch a suggestion back. The stroke is not in the file.";
      return;
    }
    var parts = userStrokes.map(function (s, i) {
      var one = HeyDoodCoach.classifyStroke(s.points, s.tool) || "none";
      return "Stroke " + (i + 1) + " (" + one + "): " + formatPoints(s.points);
    });
    sketchNote = "The user sketched " + userStrokes.length + " strokes. " + parts.join(". ")
      + ". Class: " + cls
      + ". Sketch a suggestion back. The strokes are not in the file.";
  }

  function rubbedNormalized(raw, w, h) {
    var pixelStrokes = userStrokes.map(function (s) {
      return {
        points: (s.points || []).map(function (p) { return { nx: p.nx * w, ny: p.ny * h }; }),
        tool: s.tool,
        width: s.width,
      };
    });
    var eraser = raw.map(function (p) { return { nx: p.x, ny: p.y }; });
    var rubbed = HeyDoodCoach.eraseStrokes(pixelStrokes, eraser, Math.max(10, sketchWidth * 2.5));
    return rubbed.map(function (s) {
      return {
        points: s.points.map(function (p) {
          return {
            nx: Math.max(0, Math.min(1, p.nx / w)),
            ny: Math.max(0, Math.min(1, p.ny / h)),
          };
        }).filter(function (p) { return isFinite(p.nx) && isFinite(p.ny); }),
        tool: s.tool,
        width: s.width,
      };
    }).filter(function (s) { return s.points.length >= 2; });
  }

  function commitGesture(raw, size) {
    if (!raw || !raw.length || size.width < 1 || size.height < 1) {
      drawSketch();
      return;
    }
    if (sketchTool === "eraser") {
      var before = inkKey(userStrokes);
      var next = rubbedNormalized(raw, size.width, size.height);
      if (inkKey(next) === before) {
        drawSketch();
        return;
      }
      userStrokes = next;
      pushUndo();
      rebuildNote();
      drawSketch();
      return;
    }
    var samples = raw.map(function (p) { return { nx: p.x, ny: p.y }; });
    if (sketchTool === "pen" && HeyDoodCoach.streamline) samples = HeyDoodCoach.streamline(samples, 0.45);
    var simplified = simplifyStroke(samples.map(function (p) { return { x: p.nx, y: p.ny }; }), 12);
    if (sketchTool === "pointer" && simplified.length === 1) {
      simplified.push({ x: simplified[0].x + 1, y: simplified[0].y + 1 });
    }
    if (simplified.length < 2) {
      drawSketch();
      return;
    }
    var minX = simplified[0].x;
    var maxX = minX;
    var minY = simplified[0].y;
    var maxY = minY;
    var points = simplified.map(function (p) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      return {
        nx: Math.max(0, Math.min(1, p.x / size.width)),
        ny: Math.max(0, Math.min(1, p.y / size.height)),
      };
    });
    if (sketchTool === "pen" && maxX - minX < 8 && maxY - minY < 8) {
      drawSketch();
      return;
    }
    userStrokes.push({
      points: points,
      width: sketchWidth,
      tool: sketchTool === "pointer" ? "pointer" : "pen",
    });
    if (userStrokes.length > 24) userStrokes.shift();
    pushUndo();
    rebuildNote();
    drawSketch();
  }

  function armSurface() {
    var glass = document.getElementById("hey-dood-glass");
    if (!glass || glass._doudSketch) return;
    glass._doudSketch = true;
    function localPoint(ev) {
      var rect = glass.getBoundingClientRect();
      var sx = rect.width > 0 ? glass.width / rect.width : 1;
      var sy = rect.height > 0 ? glass.height / rect.height : 1;
      return { x: (ev.clientX - rect.left) * sx, y: (ev.clientY - rect.top) * sy };
    }
    glass.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      if (!document.body.classList.contains("doud-your-turn")) return;
      ev.preventDefault();
      fitGlass();
      sketchDrag = { raw: [localPoint(ev)] };
      suggestStroke = [];
      try { glass.setPointerCapture(ev.pointerId); } catch (e) {}
      drawSketch();
    });
    glass.addEventListener("pointermove", function (ev) {
      if (!sketchDrag) return;
      sketchDrag.raw.push(localPoint(ev));
      drawSketch();
    });
    function endGesture() {
      if (!sketchDrag) return;
      var raw = sketchDrag.raw;
      sketchDrag = null;
      commitGesture(raw, { width: glass.width, height: glass.height });
    }
    glass.addEventListener("pointerup", endGesture);
    glass.addEventListener("pointercancel", endGesture);
  }

  /* -------------------------------------------------- named Dood commands */

  function clickIfLive(id) {
    var btn = document.getElementById(id);
    if (!btn || btn.disabled || btn.classList.contains("hidden")) return false;
    btn.click();
    return true;
  }

  function runAction(action) {
    if (action === "my-turn") { setTurn(true); return; }
    if (action === "your-turn") { setTurn(false); return; }
    if (action === "connect") {
      if (!clickIfLive("btn-connect")) say("Connect is busy right now. Try again in a moment.");
      return;
    }
    if (action === "seal") {
      if (!clickIfLive("btn-seal")) say("Connect first, then say seal.");
      return;
    }
    if (action === "land") {
      // Land is the only write into Working. Only when the panel already offers it.
      if (!clickIfLive("btn-land")) say("Nothing to land. Hover or click a past moment first, then say land.");
      return;
    }
    if (action === "disconnect") {
      say("Disconnect is not a panel button in Illustrator yet. Close the file to let go of the vault.");
      return;
    }
    if (action === "panel") {
      var card = document.getElementById("hey-dood-card");
      if (card) card.classList.remove("hidden");
      return;
    }
    if (action === "version") {
      var pv = document.getElementById("panel-version");
      var text = pv ? pv.textContent : "Doud";
      say(text);
      speak(text);
    }
  }

  /* ------------------------------------------------------------- ask */

  function readEsiConfig() {
    try {
      var os = require("os");
      var fs = require("fs");
      var path = require("path");
      var home = path.join(os.homedir(), ".esi");
      var active = JSON.parse(fs.readFileSync(path.join(home, "config.json"), "utf8"));
      var id = active && active.activeProfile;
      if (id) {
        var profilePath = path.join(home, "profiles", id + ".json");
        if (fs.existsSync(profilePath)) {
          var profile = JSON.parse(fs.readFileSync(profilePath, "utf8"));
          if (profile && (profile.appUrl || profile.deviceLeaseToken || profile.accessToken)) {
            if (!profile.appUrl && active.appUrl) profile.appUrl = active.appUrl;
            return profile;
          }
        }
      }
      return active;
    } catch (e) {
      return null;
    }
  }

  /** OOO memory layer view from the panel (vault, sheet, last Seal). Null when not connected. */
  function workContext() {
    try {
      return window.DoodPanelContext && window.DoodPanelContext.work ? window.DoodPanelContext.work() : null;
    } catch (e) {
      return null;
    }
  }

  /** Plain description of the artboard. Empty when the host cannot answer. */
  function geometryNote() {
    try {
      if (!window.DoodPanelContext || !window.DoodPanelContext.geometry) return Promise.resolve("");
      return Promise.resolve(window.DoodPanelContext.geometry()).then(function (note) {
        return note ? String(note) : "";
      });
    } catch (e) {
      return Promise.resolve("");
    }
  }

  function withGeometry(context) {
    return geometryNote().then(function (note) {
      var next = context ? Object.assign({}, context) : {};
      if (note) next.geometry_note = note;
      next.doing = HeyDoodCoach.guessDoing(next.geometry_note, next.recent_moments, next.last_seal, strokeClass);
      lastDoing = next.doing;
      return next;
    });
  }

  /** One artboard PNG for the vision call. Null when the panel cannot capture. */
  function captureBase64() {
    try {
      if (!window.DoodPanelContext || !window.DoodPanelContext.captureBase64) return Promise.resolve(null);
      return window.DoodPanelContext.captureBase64();
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function askVision(text, localLesson) {
    var cfg = readEsiConfig();
    if (!cfg || !cfg.appUrl) return;
    var headers = { "Content-Type": "application/json" };
    if (cfg.accessToken) headers.Authorization = "Bearer " + String(cfg.accessToken).trim();
    if (cfg.deviceLeaseToken) headers["x-echo-device-lease"] = String(cfg.deviceLeaseToken).trim();
    var url = String(cfg.appUrl).replace(/\/+$/, "") + "/api/dood/hey";
    withGeometry(workContext())
      .then(function (context) {
        return captureBase64().then(function (png) {
          return { context: context, png: png };
        });
      })
      .then(function (shot) {
        var png = shot.png;
        // HeyClicky loop, our route: one screenshot + the phrase + what OOO remembers.
        var context = shot.context ? Object.assign({}, shot.context) : {};
        var howLine = HeyDoodCoach.howToLine(HeyDoodCoach.readHowTo(readHowToText()));
        if (howLine) context.howto = howLine;
        return fetch(url, {
          method: "POST",
          headers: headers,
          body: JSON.stringify({
            host: "illustrator",
            utterance: text,
            image_base64: png || undefined,
            image_media_type: png ? "image/png" : undefined,
            context: context,
          }),
        });
      })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (raw) {
        var lesson = HeyDoodCoach.applyVisionLesson(raw, "illustrator");
        if (!lesson || lesson.executes_geometry || !lesson.speak) {
          showVisionFallback(localLesson);
          return;
        }
        var profile = HeyDoodCoach.readCallNameProfile(homeUnlockText());
        lesson.job = HeyDoodCoach.resolveJob(lesson.job, strokeClass, text);
        lesson.speak = HeyDoodCoach.speakWithGuess(lesson.speak, lastDoing, lesson.job);
        lesson.speak = HeyDoodCoach.address(lesson.speak, profile.call_name);
        ideaWaiting = lesson.job === "stuck";
        showLesson(lesson);
      })
      .catch(function () {
        showVisionFallback(localLesson);
      });
  }

  function showVisionFallback(localLesson) {
    if (!localLesson) return;
    var profile = HeyDoodCoach.readCallNameProfile(homeUnlockText());
    var spoken = HeyDoodCoach.withVisionFallback(localLesson.speak);
    var localSteps = localLesson.steps || [];
    showLesson({
      speak: HeyDoodCoach.address(spoken, profile.call_name),
      steps: localSteps.slice(0, 1),
      next: localLesson.next || localSteps[1] || "",
      mark: localLesson.mark,
      id: localLesson.id,
      executes_geometry: false,
    });
  }

  function homeUxConsent() {
    try {
      var os = require("os");
      var fs = require("fs");
      var path = require("path");
      var file = path.join(os.homedir(), ".esi", "ux-consent.json");
      if (!fs.existsSync(file)) return false;
      return HeyDoodCoach.readUxConsent(fs.readFileSync(file, "utf8"));
    } catch (e) {
      return false;
    }
  }

  function trackDoud(eventName, action) {
    if (!homeUxConsent()) return;
    var cfg = readEsiConfig();
    if (!cfg || !cfg.appUrl) return;
    var headers = { "Content-Type": "application/json" };
    if (cfg.accessToken) headers.Authorization = "Bearer " + String(cfg.accessToken).trim();
    if (cfg.deviceLeaseToken) headers["x-echo-device-lease"] = String(cfg.deviceLeaseToken).trim();
    fetch(String(cfg.appUrl).replace(/\/+$/, "") + "/api/analytics/events", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        event: eventName,
        connector: "illustrator",
        props: { host: "illustrator", action: action || undefined },
      }),
    }).catch(function () {});
  }

  function ask(text) {
    if (!text || !String(text).trim()) return;
    if (HeyDoodCoach.isMicFailureLine && HeyDoodCoach.isMicFailureLine(text)) return;
    var raw = homeUnlockText();
    var profile = HeyDoodCoach.readCallNameProfile(raw);
    var name = profile.call_name || "";
    if (ideaWaiting) {
      var idea = HeyDoodCoach.ideaReply(text);
      if (idea === "accept") {
        ideaWaiting = false;
        strokeClass = "";
        userStrokes = [];
        undoStack = [];
        suggestStroke = [];
        sketchNote = "";
        drawSketch();
        var handoff = HeyDoodCoach.handoffLesson("illustrator");
        handoff.speak = HeyDoodCoach.address(handoff.speak, name);
        showLesson(handoff);
        return;
      }
      if (idea === "reject") {
        suggestStroke = [];
        drawSketch();
        var again = HeyDoodCoach.address("Sketch another try. I still have the history of this sheet.", name);
        say(again);
        speak(again);
        return;
      }
    }
    var intro = HeyDoodCoach.handleCallNameIntro(profile, text, "illustrator");
    if (intro && intro.heard) {
      if (intro.profilePatch) writeHeyDoodJson(HeyDoodCoach.mergeProfileJson(raw, intro.profilePatch));
      say(intro.speak);
      speak(intro.speak);
      trackDoud("doud.intro", intro.action);
      if (intro.followUp) ask(intro.followUp);
      return;
    }
    var howTo = HeyDoodCoach.readHowTo(readHowToText());
    var howReply = HeyDoodCoach.howToReply(text);
    if (howReply && howTo.id) {
      var replay = HeyDoodCoach.findToolLesson(howTo.id);
      if (replay) {
        showHowToTurn(HeyDoodCoach.presentHowTo(replay, howTo, text), name);
        return;
      }
    }
    var lesson = HeyDoodCoach.coach("illustrator", text);
    if (!lesson.heard) return;
    trackDoud(lesson.action ? (lesson.action === "status" ? "doud.status" : "doud.action") : "doud.lesson", lesson.action);
    if (lesson.action === "status") {
      withGeometry(workContext()).then(function (context) {
        var status = HeyDoodCoach.address(HeyDoodCoach.statusSpeak(context), name);
        say(status);
        speak(status);
      });
      return;
    }
    if (lesson.action) {
      var actionLine = HeyDoodCoach.address(lesson.speak, name);
      say(actionLine);
      speak(actionLine);
      runAction(lesson.action);
      return;
    }
    if (lesson.executes_geometry) return;
    lesson.speak = HeyDoodCoach.address(lesson.speak, name);
    var sketch = takeSketch();
    var said = text || "";
    if (sketch) said = said + " " + sketch;
    if (HeyDoodCoach.wantsVision(lesson) || sketch) {
      askVision(said, lesson);
      return;
    }
    if (lesson.reason === "corpus" || lesson.reason === "do") {
      showHowToTurn(HeyDoodCoach.presentHowTo(lesson, howTo, text), name);
      return;
    }
    showLesson(lesson);
  }

  /* ------------------------------------------------------------ listen */

  function floatPeak(pcm) {
    var peak = 0;
    for (var i = 0; i < pcm.length; i++) {
      var a = pcm[i] < 0 ? -pcm[i] : pcm[i];
      if (a > peak) peak = a;
    }
    return peak;
  }

  function stopPttHold() {
    if (!pttHolding) return;
    pttHolding = false;
    var btn = document.getElementById("hey-dood-listen");
    if (btn) btn.textContent = "Hold to talk";
    try {
      if (pttProc) pttProc.disconnect();
    } catch (e) {}
    try {
      if (pttStream) pttStream.getTracks().forEach(function (t) { t.stop(); });
    } catch (e) {}
    try {
      if (pttCtx) pttCtx.close();
    } catch (e) {}
    pttProc = null;
    pttStream = null;
    var ctxRate = pttCtx && pttCtx.sampleRate ? pttCtx.sampleRate : 16000;
    pttCtx = null;
    var chunks = pttChunks;
    pttChunks = [];
    var n = 0;
    for (var i = 0; i < chunks.length; i++) n += chunks[i].length;
    if (n < 4000) {
      say("That clip was quiet. Hold Listen and speak toward the mic.");
      speak("That clip was quiet. Hold Listen and speak toward the mic.");
      return;
    }
    var w = whisperPaths();
    if (!w.ok) {
      say("Doud could not find Whisper on this PC. Tap Mic test first.");
      return;
    }
    var pcm = new Float32Array(n);
    var offset = 0;
    for (var j = 0; j < chunks.length; j++) {
      pcm.set(chunks[j], offset);
      offset += chunks[j].length;
    }
    if (floatPeak(pcm) < 200 / 32768) {
      var quietLevel = "That clip was quiet. Hold Listen and speak toward the mic.";
      say(quietLevel);
      speak(quietLevel);
      return;
    }
    var path = require("path");
    var os = require("os");
    var fs = require("fs");
    var cp = require("child_process");
    var file = path.join(os.tmpdir(), "doud-ptt.wav");
    fs.writeFileSync(file, wavBytes(pcm, ctxRate));
    transcribeWav(w.model, file, function (err, heard) {
      if (!heard) {
        var line = err
          ? "Doud could not run Whisper. Tap Mic test."
          : "Doud heard audio but could not make out words. Try again, a bit louder.";
        say(line);
        speak(line);
        return;
      }
      ask(heard);
    });
  }

  function startPttHold() {
    if (pttHolding || micTesting) return;
    if (!micOk()) {
      runMicTest(function (ok) {
        if (ok) startPttHold();
      });
      return;
    }
    var w = whisperPaths();
    if (!w.ok) {
      ensureWhisper(function (ready) {
        if (ready) startPttHold();
      });
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say("This panel cannot hear you. Type what you need instead.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      pttHolding = true;
      pttStream = stream;
      pttChunks = [];
      pttCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      var source = pttCtx.createMediaStreamSource(stream);
      pttProc = pttCtx.createScriptProcessor(4096, 1, 1);
      pttProc.onaudioprocess = function (e) {
        if (!pttHolding) return;
        pttChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      };
      source.connect(pttProc);
      pttProc.connect(pttCtx.destination);
      var btn = document.getElementById("hey-dood-listen");
      if (btn) btn.textContent = "Listening…";
    }).catch(function () {
      say("I could not open your microphone. Allow the mic for this app.");
    });
  }

  function stopListen() {
    if (pttHolding) {
      stopPttHold();
      return;
    }
    listening = false;
    var btn = document.getElementById("hey-dood-listen");
    if (btn) btn.textContent = readPttConfig().enabled && !readPttConfig().continuousListen ? "Hold to talk" : "Listen";
    try {
      if (recognition) recognition.stop();
    } catch (e) {}
    if (window.__doudWhisperStop) {
      try { window.__doudWhisperStop(); } catch (e) {}
      window.__doudWhisperStop = null;
    }
    stopWhisperServer();
  }

  var lastRepeatAsk = 0;
  function askRepeat(line) {
    var now = Date.now();
    if (now - lastRepeatAsk < 15000) return;
    lastRepeatAsk = now;
    say(line);
    speak(line);
  }

  function wavBytes(samples, rate) {
    var buffer = Buffer.alloc(44 + samples.length * 2);
    buffer.write("RIFF", 0);
    buffer.writeUInt32LE(36 + samples.length * 2, 4);
    buffer.write("WAVE", 8);
    buffer.write("fmt ", 12);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(rate, 24);
    buffer.writeUInt32LE(rate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write("data", 36);
    buffer.writeUInt32LE(samples.length * 2, 40);
    for (var i = 0; i < samples.length; i++) {
      var s = Math.max(-1, Math.min(1, samples[i]));
      buffer.writeInt16LE(s < 0 ? s * 0x8000 : s * 0x7fff, 44 + i * 2);
    }
    return buffer;
  }

  function runMicTest(onDone) {
    if (micTesting) return;
    if (listening) stopListen();
    var w = whisperPaths();
    if (!w.ok) {
      ensureWhisper(function (ready) {
        if (ready) runMicTest(onDone);
        else {
          var wait =
            "Doud could not fetch speech tools yet. Tap Mic test again, or type here.";
          say(wait);
          speak(wait);
          if (onDone) onDone(false);
        }
      });
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      var noMic = "This panel cannot hear you. Type what you need instead.";
      say(noMic);
      speak(noMic);
      if (onDone) onDone(false);
      return;
    }
    micTesting = true;
    var prompt = HeyDoodCoach.LISTEN_PROMPT || "Listening for three seconds. Say hey doud, or anything.";
    speak(prompt);
    say(prompt);
    var path = require("path");
    var os = require("os");
    var fs = require("fs");
    var cp = require("child_process");
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(function (stream) {
        var ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
        var source = ctx.createMediaStreamSource(stream);
        var proc = ctx.createScriptProcessor(4096, 1, 1);
        var chunks = [];
        proc.onaudioprocess = function (e) {
          chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        source.connect(proc);
        proc.connect(ctx.destination);
        window.setTimeout(function () {
          try {
            proc.disconnect();
          } catch (e) {}
          try {
            source.disconnect();
          } catch (e) {}
          try {
            stream.getTracks().forEach(function (t) {
              t.stop();
            });
          } catch (e) {}
          try {
            ctx.close();
          } catch (e) {}
          micTesting = false;
          var n = 0;
          for (var i = 0; i < chunks.length; i++) n += chunks[i].length;
          if (n < 8000) {
            var quiet =
              "I did not hear anything. Check the mic, then tap Mic test again.";
            say(quiet);
            speak(quiet);
            if (onDone) onDone(false);
            return;
          }
          var pcm = new Float32Array(n);
          var offset = 0;
          for (var j = 0; j < chunks.length; j++) {
            pcm.set(chunks[j], offset);
            offset += chunks[j].length;
          }
          var file = path.join(os.tmpdir(), "doud-mic-test.wav");
          fs.writeFileSync(file, wavBytes(pcm, ctx.sampleRate || 16000));
          transcribeWav(w.model, file, function (err, heard) {
              if (!heard) {
                var empty =
                  "I did not hear anything. Check the mic, then tap Mic test again.";
                say(empty);
                speak(empty);
                if (onDone) onDone(false);
                return;
              }
              var repeat = "I heard: " + heard;
              say(repeat);
              speak(repeat);
              setMicOk();
              if (onDone) onDone(true);
          });
        }, 3000);
      })
      .catch(function () {
        micTesting = false;
        var denied =
          "I could not open your microphone. Allow the mic for this app, then tap Mic test again.";
        say(denied);
        speak(denied);
        if (onDone) onDone(false);
      });
  }

  function startWhisper() {
    var path = require("path");
    var os = require("os");
    var fs = require("fs");
    var cp = require("child_process");
    var w = whisperPaths();
    if (!w.ok) {
      ensureWhisper(function (ready) {
        if (ready) startWhisper();
        else say("Doud could not fetch speech tools yet. Tap Mic test, or type here.");
      });
      return;
    }
    var exe = w.exe;
    var model = w.model;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say("This panel cannot hear you. Type what you need instead.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      var source = ctx.createMediaStreamSource(stream);
      var proc = ctx.createScriptProcessor(4096, 1, 1);
      var chunks = [];
      var busy = false;
      proc.onaudioprocess = function (e) {
        if (!listening || busy) return;
        chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        var n = 0;
        for (var i = 0; i < chunks.length; i++) n += chunks[i].length;
        if (n < 16000 * 4) return;
        var pcm = new Float32Array(n);
        var offset = 0;
        for (var j = 0; j < chunks.length; j++) {
          pcm.set(chunks[j], offset);
          offset += chunks[j].length;
        }
        chunks = [];
        busy = true;
        var file = path.join(os.tmpdir(), "doud-ai-listen.wav");
        fs.writeFileSync(file, wavBytes(pcm, ctx.sampleRate || 16000));
        transcribeWav(model, file, function (err, heard) {
          busy = false;
          if (floatPeak(pcm) < 200 / 32768) {
            askRepeat("That clip was quiet. Hold Listen and speak toward the mic.");
            return;
          }
          if (!heard) {
            askRepeat("Doud heard audio but could not make out words. Try again, a bit louder.");
            return;
          }
          ask(heard);
        });
      };
      source.connect(proc);
      proc.connect(ctx.destination);
      listening = true;
      var btn = document.getElementById("hey-dood-listen");
      if (btn) btn.textContent = "Stop";
      window.__doudWhisperStop = function () {
        try { proc.disconnect(); } catch (e) {}
        try { source.disconnect(); } catch (e) {}
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        try { ctx.close(); } catch (e) {}
      };
    }).catch(function () {
      say("This panel cannot hear you. Type what you need instead.");
    });
  }

  function startListen() {
    if (!micOk()) {
      runMicTest(function (ok) {
        if (ok) startListen();
      });
      return;
    }
    if (process.platform === "win32") {
      startWhisper();
      return;
    }
    var Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      say("This panel cannot hear you. Type what you need instead.");
      return;
    }
    if (!recognition) {
      recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onresult = function (event) {
        var last = event.results[event.results.length - 1];
        if (!last || !last[0]) return;
        ask(last[0].transcript);
      };
      recognition.onend = function () {
        if (listening) {
          try { recognition.start(); } catch (e) { listening = false; }
        }
      };
    }
    listening = true;
    var btn = document.getElementById("hey-dood-listen");
    if (btn) btn.textContent = "Stop";
    try { recognition.start(); } catch (e) {}
  }

  /* ------------------------------------------------------------- mount */

  function mount() {
    var unlockText = homeUnlockText();
    if (!HeyDoodCoach.readUnlock(unlockText)) return;
    voiceBuild = /"buddy"\s*:\s*"voice"/.test(unlockText);
    var options = document.getElementById("options-row");
    if (!options || document.getElementById("hey-dood-row")) return;
    var row = document.createElement("div");
    row.id = "hey-dood-row";
    row.style.flex = "1 1 100%";
    row.innerHTML =
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button type="button" id="hey-dood-mic" title="Doud listens once and repeats what it heard">Mic test</button>' +
      '<button type="button" id="hey-dood-listen" title="Hold to talk, then release to send">Hold to talk</button>' +
      '<span id="hey-dood-ptt-note" style="font-size:10px;color:var(--esi-text-muted);"></span>' +
      '<span id="hey-dood-turn" class="hidden" title="Sketch on the panel pad. The ink stays off the artboard." style="display:inline-flex;align-items:center;gap:4px;color:var(--esi-accent);font-size:11px;cursor:pointer;">' +
      '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M2 1 L2 13 L5 10 L8 15 L10 14 L7 9 L11 9 Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
      "Your turn</span>" +
      "</div>" +
      '<input id="hey-dood-q" type="text" placeholder="hey doud, show me the pen" style="width:100%;margin-top:6px;background:var(--esi-bg);color:var(--esi-text);border:1px solid var(--esi-border-subtle);border-radius:6px;padding:4px 6px;" />' +
      '<div id="hey-dood-tools">' +
      '<button type="button" id="hey-dood-tool-pen" data-on="1">Pen</button>' +
      '<button type="button" id="hey-dood-tool-point">Point</button>' +
      '<button type="button" id="hey-dood-tool-erase">Erase</button>' +
      '<button type="button" id="hey-dood-tool-undo" disabled>Undo</button>' +
      '<button type="button" id="hey-dood-size-fine">Fine</button>' +
      '<button type="button" id="hey-dood-size-mid" data-on="1">Mid</button>' +
      '<button type="button" id="hey-dood-size-bold">Bold</button>' +
      "</div>" +
      '<p id="hey-dood-sketch-hint">Panel sketch. Not the artboard. Ink stays off the file.</p>' +
      '<canvas id="hey-dood-glass" width="280" height="148"></canvas>' +
      '<div id="hey-dood-card" class="hidden" style="margin-top:6px;padding:6px;border:1px solid var(--esi-border-subtle);border-radius:6px;">' +
      '<span id="hey-dood-mark" data-kind="arrow" style="display:inline-block;width:18px;height:18px;margin-right:6px;vertical-align:middle;border:2px solid var(--esi-accent);border-radius:50%;"></span>' +
      '<span id="hey-dood-say"></span>' +
      '<div id="hey-dood-steps" style="color:var(--esi-text-muted);margin-top:4px;"></div>' +
      "</div>";
    options.appendChild(row);
    var turn = document.getElementById("hey-dood-turn");
    if (turn) turn.addEventListener("click", function () { setTurn(true); });
    function wireSketch(id, fn) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("click", function (ev) {
        ev.preventDefault();
        fn();
        paintToolButtons();
      });
    }
    wireSketch("hey-dood-tool-pen", function () { sketchTool = "pen"; });
    wireSketch("hey-dood-tool-point", function () { sketchTool = "pointer"; });
    wireSketch("hey-dood-tool-erase", function () { sketchTool = "eraser"; });
    wireSketch("hey-dood-tool-undo", undoStroke);
    wireSketch("hey-dood-size-fine", function () { sketchWidth = 2; });
    wireSketch("hey-dood-size-mid", function () { sketchWidth = 4; });
    wireSketch("hey-dood-size-bold", function () { sketchWidth = 8; });
    var micBtn = document.getElementById("hey-dood-mic");
    if (micBtn) micBtn.addEventListener("click", function () { runMicTest(); });
    var ptt = readPttConfig();
    var pttNote = document.getElementById("hey-dood-ptt-note");
    if (pttNote && ptt.enabled && !ptt.continuousListen) {
      pttNote.textContent =
        "Hold " +
        ptt.chord +
        " while Illustrator or the Doud panel is focused.";
    }
    if (
      ptt.enabled &&
      !ptt.continuousListen &&
      typeof HeyDoodPttChord !== "undefined" &&
      HeyDoodPttChord.installWindowPtt
    ) {
      if (disposePttChord) disposePttChord();
      var chordSpec = HeyDoodPttChord.pickChord(ptt);
      try {
        if (typeof CSInterface === "function" && HeyDoodPttChord.cepInterestJson) {
          var pttCs = new CSInterface();
          if (pttCs.registerKeyEventsInterest) {
            pttCs.registerKeyEventsInterest(HeyDoodPttChord.cepInterestJson(chordSpec));
          }
        }
      } catch (e) {}
      disposePttChord = HeyDoodPttChord.installWindowPtt(
        chordSpec,
        function () {
          startPttHold();
        },
        function () {
          stopPttHold();
        },
      );
    }
    var listen = document.getElementById("hey-dood-listen");
    if (listen) {
      if (ptt.enabled && !ptt.continuousListen) {
        listen.addEventListener("mousedown", function (e) {
          e.preventDefault();
          startPttHold();
        });
        listen.addEventListener("mouseup", function () { stopPttHold(); });
        listen.addEventListener("mouseleave", function () { stopPttHold(); });
      } else {
        listen.addEventListener("click", function () {
          if (listening) stopListen();
          else startListen();
        });
      }
    }
    var input = document.getElementById("hey-dood-q");
    if (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.stopPropagation();
        ask(input.value);
        input.value = "";
      });
    }
    // Voice build: mic check once, then listen. No welcome line. Doud speaks only after a wake.
    if (voiceBuild) {
      if (!micOk()) runMicTest();
      else if (ptt.continuousListen) startListen();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
