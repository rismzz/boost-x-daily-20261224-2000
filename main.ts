// Courier for the boost-x-daily-20261224-2000 entry (Node 22, stdlib only).
// The entry itself lives on X; this program only validates POSTS.json and
// delivers it byte-identically to the output directory.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function fail(msg: string): never {
  console.error(`invalid POSTS.json: ${msg}`);
  process.exit(1);
}

let raw: Buffer;
try {
  raw = readFileSync(join(botDir, "POSTS.json"));
} catch {
  fail(`cannot read POSTS.json under ${botDir}`);
}

let doc: unknown;
try {
  doc = JSON.parse(raw.toString("utf8"));
} catch {
  fail("not valid JSON");
}

if (typeof doc !== "object" || doc === null || Array.isArray(doc)) {
  fail('top level must be an object like {"posts":[...]}');
}
const extraKeys = Object.keys(doc as Record<string, unknown>).filter((k) => k !== "posts");
if (extraKeys.length > 0) fail(`unexpected top-level key(s): ${extraKeys.join(", ")}`);
const posts = (doc as Record<string, unknown>).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail("posts must be a list of 1 to 4 addresses");
}

const seenIds = new Set<string>();
let account: string | null = null;

for (const item of posts) {
  if (typeof item !== "string") fail("every post address must be a string");
  let url: URL;
  try {
    url = new URL(item);
  } catch {
    fail(`not a URL: ${item}`);
  }
  if (url.protocol !== "https:") fail(`address must use https: ${item}`);
  const host = url.hostname.toLowerCase();
  if (!["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"].includes(host)) {
    fail(`address must be on x.com or twitter.com: ${item}`);
  }
  const m = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/);
  if (!m) fail(`address must look like /<handle>/status/<id>: ${item}`);
  const handle = m[1].toLowerCase();
  const id = m[2];
  if (handle === "placeholder" || /^0+$/.test(id)) {
    fail("placeholder address still present — swap in a real post first");
  }
  // X route names are not accounts, and real status ids are long digit runs.
  if (["home", "explore", "search", "i", "intent", "share", "settings"].includes(handle)) {
    fail(`handle is an X route, not an account: ${item}`);
  }
  if (id.length < 10 || id.length > 25) fail(`implausible status id: ${item}`);
  if (handle === "makefunai") fail("posts must be the entrant's own, never @makefunai's");
  if (seenIds.has(id)) fail(`duplicate status id ${id}`);
  seenIds.add(id);
  if (account === null) account = handle;
  else if (account !== handle) fail("all posts must come from one X account");
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), raw);
console.log(`delivered ${posts.length} post address(es) from @${account}`);
