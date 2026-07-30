import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Load GODADDY_* from new/esi/.env.local (not committed). */
export function loadGodaddyEnv() {
  const file = path.join(__dirname, "..", "..", ".env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && key.startsWith("GODADDY_")) {
      process.env[key] = val;
    }
  }
}

export function godaddyHeaders() {
  const key = process.env.GODADDY_API_KEY?.trim();
  const secret = process.env.GODADDY_API_SECRET?.trim();
  if (!key || !secret) {
    throw new Error(
      "Missing GODADDY_API_KEY or GODADDY_API_SECRET in .env.local or environment",
    );
  }
  return {
    Authorization: `sso-key ${key}:${secret}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export function godaddyApi(domain) {
  const base = `https://api.godaddy.com/v1/domains/${domain}`;
  return {
    async request(method, path, body) {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: godaddyHeaders(),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`${method} ${path} failed (${res.status}): ${text}`);
      }
      return text ? JSON.parse(text) : null;
    },
    listRecords() {
      return this.request("GET", "/records");
    },
    replaceRecord(type, name, records, dryRun = false) {
      const encoded = encodeURIComponent(name);
      if (dryRun) {
        console.log(`[dry-run] PUT /records/${type}/${encoded}`, records);
        return Promise.resolve();
      }
      return this.request("PUT", `/records/${type}/${encoded}`, records).then(() => {
        console.log(`updated ${type} ${name} →`, records.map((r) => r.data).join(", "));
      });
    },
    deleteRecord(type, name, dryRun = false) {
      const encoded = encodeURIComponent(name);
      if (dryRun) {
        console.log(`[dry-run] DELETE /records/${type}/${encoded}`);
        return Promise.resolve();
      }
      return this.request("DELETE", `/records/${type}/${encoded}`)
        .then(() => console.log(`deleted ${type} ${name}`))
        .catch((err) => {
          if (String(err.message).includes("404")) {
            console.log(`skip delete ${type} ${name} (not found)`);
            return;
          }
          throw err;
        });
    },
  };
}

/** GoDaddy uses bare label for subdomains (auth, not auth.tryesi.com). */
export function godaddyRecordName(fqdn, apexDomain) {
  if (fqdn === apexDomain) return "@";
  const suffix = `.${apexDomain}`;
  if (fqdn.endsWith(suffix)) return fqdn.slice(0, -suffix.length);
  return fqdn;
}
