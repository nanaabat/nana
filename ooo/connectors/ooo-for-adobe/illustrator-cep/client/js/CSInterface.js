/* Compact CSInterface for the Dood CEP panel (Adobe CEP 9+). Only what Dood uses. */
function CSInterface() {}

CSInterface.THEME_COLOR_CHANGED_EVENT = "com.adobe.csxs.events.ThemeColorChanged";

CSInterface.prototype._cep = function () {
  return typeof window !== "undefined" ? window.__adobe_cep__ : null;
};

CSInterface.prototype.evalScript = function (script, callback) {
  if (callback === null || callback === undefined) {
    callback = function () {};
  }
  var cep = this._cep();
  if (!cep) {
    callback("EvalScript error.");
    return;
  }
  cep.evalScript(script, callback);
};

CSInterface.prototype.getExtensionID = function () {
  var cep = this._cep();
  return cep ? cep.getExtensionId() : "";
};

/** Host skin, fonts, and app id. Returns null outside CEP. */
CSInterface.prototype.getHostEnvironment = function () {
  var cep = this._cep();
  if (!cep || typeof cep.getHostEnvironment !== "function") return null;
  try {
    var raw = cep.getHostEnvironment();
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch (e) {
    return null;
  }
};

CSInterface.prototype.addEventListener = function (type, listener) {
  var cep = this._cep();
  if (!cep || typeof cep.addEventListener !== "function") return false;
  cep.addEventListener(type, listener, null);
  return true;
};

CSInterface.prototype.removeEventListener = function (type, listener) {
  var cep = this._cep();
  if (!cep || typeof cep.removeEventListener !== "function") return false;
  cep.removeEventListener(type, listener, null);
  return true;
};

CSInterface.prototype.getSystemPath = function (kind) {
  var cep = this._cep();
  if (!cep || typeof cep.getSystemPath !== "function") return "";
  return cep.getSystemPath(kind);
};

CSInterface.prototype.openURLInDefaultBrowser = function (url) {
  var cep = this._cep();
  if (cep && typeof cep.openURLInDefaultBrowser === "function") {
    cep.openURLInDefaultBrowser(url);
    return true;
  }
  return false;
};

/** Ask the host to (re)open this panel; used so Dood shows up when Illustrator starts. */
/** Forward one chord to this panel while the Illustrator artboard is focused. */
CSInterface.prototype.registerKeyEventsInterest = function (keyEventsInterest) {
  var cep = this._cep();
  if (!cep || typeof cep.registerKeyEventsInterest !== "function") return false;
  cep.registerKeyEventsInterest(keyEventsInterest || "[]");
  return true;
};

CSInterface.prototype.requestOpenExtension = function (extensionId, params) {
  var cep = this._cep();
  if (!cep || typeof cep.requestOpenExtension !== "function") return false;
  cep.requestOpenExtension(extensionId, params || "");
  return true;
};
