#!/usr/bin/env node
import { spawn } from "node:child_process";
import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const URL = `http://127.0.0.1:${PORT}/dev/desktop`;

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
console.log("\n── Desktop bento preview ──\n");
console.log("URL:", URL);
console.log("\nCursor Simple Browser:");
console.log("  Ctrl+Shift+P → Simple Browser: Show → paste URL above\n");

if (!up) {
  console.log(`Dev server not on port ${PORT}. Run: npm run dev`);
  process.exit(1);
}

openBrowser(URL);
console.log("Opened in system browser.\n");
