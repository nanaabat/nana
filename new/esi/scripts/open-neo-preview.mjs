#!/usr/bin/env node
/**
 * Opens the neo-compare dev preview in the default browser.
 * In Cursor: Ctrl+Shift+P → "Simple Browser: Show" → paste the printed URL.
 */
import { spawn } from "node:child_process";
import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const URL = `http://127.0.0.1:${PORT}/dev/neo-compare`;

function probe() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${PORT}/`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function openBrowser(target) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", target], { detached: true, stdio: "ignore" }).unref();
    return;
  }
  if (process.platform === "darwin") {
    spawn("open", [target], { detached: true, stdio: "ignore" }).unref();
    return;
  }
  spawn("xdg-open", [target], { detached: true, stdio: "ignore" }).unref();
}

const up = await probe();
console.log("\n── Neo compare preview ──\n");
console.log("URL:", URL);
console.log("\nCursor Simple Browser (in-editor):");
console.log("  1. Ctrl+Shift+P");
console.log("  2. Simple Browser: Show");
console.log("  3. Paste:", URL);
console.log("");

if (!up) {
  console.log(`Dev server not detected on port ${PORT}.`);
  console.log(`Run: npm run dev`);
  console.log(`Then open: ${URL}\n`);
  process.exit(1);
}

openBrowser(URL);
console.log("Opened in system browser. If hidden, Alt+Tab to Chrome/Edge.\n");
