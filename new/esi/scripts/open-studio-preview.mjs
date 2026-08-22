/**
 * Open the local studio vault preview in the default browser.
 *   node scripts/open-studio-preview.mjs
 *   npm run preview:studio
 */

import { exec } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const html = join(root, "..", "public", "_vault-hub-preview.html");
const uri = pathToFileURL(html).href;

const cmd =
  process.platform === "win32"
    ? `start "" "${html}"`
    : process.platform === "darwin"
      ? `open "${html}"`
      : `xdg-open "${html}"`;

exec(cmd, (err) => {
  if (err) {
    process.stderr.write(`Could not open preview: ${err.message}\nOpen manually:\n  ${uri}\n`);
    process.exit(1);
  }
  process.stdout.write(`Opened studio local preview:\n  ${uri}\n`);
});
