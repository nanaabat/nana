#!/usr/bin/env node
const html = await fetch("https://tryesi.com/login").then((r) => r.text());
const scripts = [...html.matchAll(/src="(\/_next\/[^"]+)"/g)].map((m) => m[1]);
let auth = false;
let legacy = false;
for (const s of scripts) {
  const t = await fetch(`https://tryesi.com${s}`).then((r) => r.text()).catch(() => "");
  if (t.includes("auth.tryesi.com")) {
    auth = true;
    console.log("auth.tryesi.com in", s);
  }
  if (t.includes("etboiirlkvsrlfgwwsaj")) {
    legacy = true;
    console.log("legacy ref in", s);
  }
}
console.log("summary: auth=", auth, "legacy=", legacy);
process.exit(auth && !legacy ? 0 : 1);
