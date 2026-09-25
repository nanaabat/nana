/**
 * Doud in the Illustrator Dood panel: the voice and visual side of Dood.
 * Stays invisible unless ~/.esi/hey-dood.json says unlock true or buddy "voice".
 * Voice build listens after mount (no welcome). Quiet build never mounts.
 * Named commands click the panel's own buttons (same path as your finger).
 * Seal never Lands. Land runs only when you said land and the Land button is live.
 * Lessons never call the host to edit paths.
 */
(function () {
  "use strict";
  if (typeof HeyDoodCoach === "undefined") return;

  var listening = false;
  var recognition = null;
  var voiceBuild = false;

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

  function speak(text) {
    try {
      if (!window.speechSynthesis || !text) return;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    } catch (e) {}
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
    speak(lesson.speak);
  }

  /* ---------------------------------------------------------- whose turn */

  function setTurn(yours) {
    var badge = document.getElementById("hey-dood-turn");
    if (!badge) return;
    badge.classList.toggle("hidden", !yours);
    document.body.classList.toggle("doud-your-turn", !!yours);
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
      var text = pv ? pv.textContent : "Dood";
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
        if (!lesson || lesson.executes_geometry) return;
        var profile = HeyDoodCoach.readCallNameProfile(homeUnlockText());
        lesson.speak = HeyDoodCoach.address(lesson.speak, profile.call_name);
        showLesson(lesson);
      })
      .catch(function () {
        if (localLesson) showLesson(localLesson);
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
    showLesson(lesson);
    askVision(text, lesson);
  }

  /* ------------------------------------------------------------ listen */

  function stopListen() {
    listening = false;
    var btn = document.getElementById("hey-dood-listen");
    if (btn) btn.textContent = "Listen";
    try {
      if (recognition) recognition.stop();
    } catch (e) {}
  }

  function startListen() {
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
      '<button type="button" id="hey-dood-listen" title="Doud listens for hey doud, doud, or dude">Listen</button>' +
      '<span id="hey-dood-turn" class="hidden" title="Your turn. Say: dude, your turn" style="display:inline-flex;align-items:center;gap:4px;color:var(--esi-accent);font-size:11px;">' +
      '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M2 1 L2 13 L5 10 L8 15 L10 14 L7 9 L11 9 Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
      "Your turn</span>" +
      "</div>" +
      '<input id="hey-dood-q" type="text" placeholder="hey doud, show me the pen" style="width:100%;margin-top:6px;background:var(--esi-bg);color:var(--esi-text);border:1px solid var(--esi-border-subtle);border-radius:6px;padding:4px 6px;" />' +
      '<div id="hey-dood-card" class="hidden" style="margin-top:6px;padding:6px;border:1px solid var(--esi-border-subtle);border-radius:6px;">' +
      '<span id="hey-dood-mark" data-kind="arrow" style="display:inline-block;width:18px;height:18px;margin-right:6px;vertical-align:middle;border:2px solid var(--esi-accent);border-radius:50%;"></span>' +
      '<span id="hey-dood-say"></span>' +
      '<div id="hey-dood-steps" style="color:var(--esi-text-muted);margin-top:4px;"></div>' +
      "</div>";
    options.appendChild(row);
    var listen = document.getElementById("hey-dood-listen");
    if (listen) {
      listen.addEventListener("click", function () {
        if (listening) stopListen();
        else startListen();
      });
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
    // Voice build: listen from the start. No welcome line. Doud speaks only after a wake.
    if (voiceBuild) startListen();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
