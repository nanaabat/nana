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

  var WHISPER_BASE = "ggml-base.en.bin";
  var WHISPER_TINY = "ggml-tiny.en.bin";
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

  function pickWhisperModel(home, fs) {
    var base = require("path").join(home, WHISPER_BASE);
    if (fs.existsSync(base)) return base;
    var tiny = require("path").join(home, WHISPER_TINY);
    return fs.existsSync(tiny) ? tiny : null;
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

  function ensureWhisper(onDone) {
    var w = whisperPaths();
    if (w.ok) {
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

  function speak(text) {
    if (!text) return;
    try { if (neuralAudio) { neuralAudio.pause(); neuralAudio = null; } } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    speakNeural(text).then(function (ok) {
      if (!ok) speakBrowser(text);
    });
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
    steps.textContent = (lesson.steps || []).join(" ");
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
  }

  /* ---------------------------------------------------------- whose turn */

  function setTurn(yours) {
    var badge = document.getElementById("hey-dood-turn");
    if (!badge) return;
    badge.classList.toggle("hidden", !yours);
    document.body.classList.toggle("doud-your-turn", !!yours);
    if (!yours) {
      sketchNote = "";
      var glass = document.getElementById("hey-dood-glass");
      if (glass) glass.style.display = "none";
    }
  }

  function takeSketch() {
    var note = sketchNote;
    sketchNote = "";
    return note;
  }

  function armSketch() {
    var glass = document.getElementById("hey-dood-glass");
    if (!glass) return;
    glass.style.display = "block";
    var down = null;
    function finish(ev) {
      if (!down) return;
      var rect = glass.getBoundingClientRect();
      var x1 = down.clientX - rect.left;
      var y1 = down.clientY - rect.top;
      var x2 = ev.clientX - rect.left;
      var y2 = ev.clientY - rect.top;
      down = null;
      glass.style.display = "none";
      glass.onmousedown = null;
      glass.onmousemove = null;
      glass.onmouseup = null;
      if (rect.width < 1 || rect.height < 1) return;
      if (Math.abs(x2 - x1) < 8 && Math.abs(y2 - y1) < 8) return;
      var nx = Math.max(0, Math.min(1, ((x1 + x2) / 2) / rect.width));
      var ny = Math.max(0, Math.min(1, ((y1 + y2) / 2) / rect.height));
      sketchNote = "The user circled the panel near x " + nx.toFixed(2) + ", y " + ny.toFixed(2) + ".";
    }
    glass.onmousedown = function (ev) {
      down = ev;
    };
    glass.onmousemove = function (ev) {
      if (!down) return;
      var ctx = glass.getContext("2d");
      if (!ctx) return;
      ctx.strokeStyle = "var(--esi-accent)";
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(down.clientX - glass.getBoundingClientRect().left, down.clientY - glass.getBoundingClientRect().top);
      ctx.lineTo(ev.clientX - glass.getBoundingClientRect().left, ev.clientY - glass.getBoundingClientRect().top);
      ctx.stroke();
      down = ev;
    };
    glass.onmouseup = finish;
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
    var context = workContext();
    captureBase64()
      .then(function (png) {
        // HeyClicky loop, our route: one screenshot + the phrase + what OOO remembers.
        return fetch(url, {
          method: "POST",
          headers: headers,
          body: JSON.stringify({
            host: "illustrator",
            utterance: text,
            image_base64: png || undefined,
            image_media_type: png ? "image/png" : undefined,
            context: context || undefined,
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
        lesson.speak = HeyDoodCoach.address(lesson.speak, profile.call_name);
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
    showLesson({
      speak: HeyDoodCoach.address(spoken, profile.call_name),
      steps: localLesson.steps,
      mark: localLesson.mark,
      id: localLesson.id,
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
    var intro = HeyDoodCoach.handleCallNameIntro(profile, text, "illustrator");
    if (intro && intro.heard) {
      if (intro.profilePatch) writeHeyDoodJson(HeyDoodCoach.mergeProfileJson(raw, intro.profilePatch));
      say(intro.speak);
      speak(intro.speak);
      trackDoud("doud.intro", intro.action);
      if (intro.followUp) ask(intro.followUp);
      return;
    }
    var name = profile.call_name || "";
    var lesson = HeyDoodCoach.coach("illustrator", text);
    if (!lesson.heard) return;
    trackDoud(lesson.action ? (lesson.action === "status" ? "doud.status" : "doud.action") : "doud.lesson", lesson.action);
    if (lesson.action === "status") {
      var status = HeyDoodCoach.address(HeyDoodCoach.statusSpeak(workContext()), name);
      say(status);
      speak(status);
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
    if (HeyDoodCoach.wantsVision(lesson)) {
      var said = text || "";
      var sketch = takeSketch();
      if (sketch) said = said + " " + sketch;
      askVision(said, lesson);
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
    cp.execFile(w.exe, whisperCliArgs(w.model, file), { timeout: 20000 }, function (err, stdout, stderr) {
      var heard = stdout ? String(stdout).trim() : "";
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
          cp.execFile(
            w.exe,
            whisperCliArgs(w.model, file),
            { timeout: 20000 },
            function (err, stdout) {
              var heard = stdout ? String(stdout).trim() : "";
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
            },
          );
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
        cp.execFile(exe, whisperCliArgs(model, file), { timeout: 20000 }, function (err, stdout) {
          busy = false;
          if (floatPeak(pcm) < 200 / 32768) return;
          if (stdout && String(stdout).trim()) ask(String(stdout).trim());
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
      '<span id="hey-dood-turn" class="hidden" title="Click, then drag once. The ink stays in the panel." style="display:inline-flex;align-items:center;gap:4px;color:var(--esi-accent);font-size:11px;cursor:pointer;">' +
      '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M2 1 L2 13 L5 10 L8 15 L10 14 L7 9 L11 9 Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
      "Your turn</span>" +
      "</div>" +
      '<input id="hey-dood-q" type="text" placeholder="hey doud, show me the pen" style="width:100%;margin-top:6px;background:var(--esi-bg);color:var(--esi-text);border:1px solid var(--esi-border-subtle);border-radius:6px;padding:4px 6px;" />' +
      '<canvas id="hey-dood-glass" width="280" height="72" style="display:none;width:100%;height:72px;margin-top:6px;border:1px solid var(--esi-border-subtle);border-radius:6px;background:transparent;"></canvas>' +
      '<div id="hey-dood-card" class="hidden" style="margin-top:6px;padding:6px;border:1px solid var(--esi-border-subtle);border-radius:6px;">' +
      '<span id="hey-dood-mark" data-kind="arrow" style="display:inline-block;width:18px;height:18px;margin-right:6px;vertical-align:middle;border:2px solid var(--esi-accent);border-radius:50%;"></span>' +
      '<span id="hey-dood-say"></span>' +
      '<div id="hey-dood-steps" style="color:var(--esi-text-muted);margin-top:4px;"></div>' +
      "</div>";
    options.appendChild(row);
    var turn = document.getElementById("hey-dood-turn");
    if (turn) turn.addEventListener("click", armSketch);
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
