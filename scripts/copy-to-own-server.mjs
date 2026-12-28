/**
 * Copies the shop from Supabase to our own server: database rows and stored files.
 * It only READS from Supabase. Works with PostgreSQL 16 and 17.
 *
 *   node scripts/copy-to-own-server.mjs files   download every photo, video and PDF into ./uploads
 *   node scripts/copy-to-own-server.mjs db      copy all rows into the EMPTY database in .env
 *   node scripts/copy-to-own-server.mjs check   compare both sides, change nothing
 *
 * Before "db": the tables must exist (npx prisma db push).
 * .env        the new database (DATABASE_URL)
 * .env.source the old one: SOURCE_DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";
import { PrismaClient } from "@prisma/client";

const read = async (f) => parseEnv(await readFile(f, "utf8").catch(() => ""));
const target = { ...(await read(".env")), ...(process.env.TARGET_DATABASE_URL ? { DATABASE_URL: process.env.TARGET_DATABASE_URL } : {}) };
const source = await read(".env.source");
const UPLOADS = path.resolve(process.env.UPLOADS_DIR || "uploads");
const stop = (msg) => { console.error("STOPPED: " + msg); process.exit(1); };
const need = (k) => source[k] || stop(`${k} is missing in .env.source`);

const base = need("SUPABASE_URL").replace(/\/$/, "");
const bucket = source.SUPABASE_BUCKET || "nupal";
const publicPrefix = `${base}/storage/v1/object/public/${bucket}/`;

async function bucketFiles(prefix = "") {
  const key = need("SUPABASE_SERVICE_ROLE_KEY");
  const found = [];
  for (let offset = 0; ; offset += 100) {
    const res = await fetch(`${base}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) stop(`Supabase refused the file list (${res.status})`);
    const page = await res.json();
    for (const f of page) {
      const name = prefix ? `${prefix}/${f.name}` : f.name;
      if (!f.id) found.push(...(await bucketFiles(name))); // a folder
      else if (!f.name.startsWith(".")) found.push({ name, size: f.metadata?.size ?? -1 });
    }
    if (page.length < 100) return found;
  }
}

const sizeOnDisk = async (name) => (await stat(path.join(UPLOADS, name)).catch(() => null))?.size ?? -1;

async function files() {
  const list = await bucketFiles();
  let done = 0, skipped = 0, next = 0;
  const worker = async () => {
    while (next < list.length) {
      const f = list[next++];
      const to = path.join(UPLOADS, f.name);
      if (!to.startsWith(UPLOADS + path.sep)) stop("strange file name: " + f.name);
      if ((await sizeOnDisk(f.name)) === f.size) { skipped++; continue; }
      const res = await fetch(publicPrefix + f.name.split("/").map(encodeURIComponent).join("/"));
      if (!res.ok) stop(`could not download ${f.name} (${res.status})`);
      await mkdir(path.dirname(to), { recursive: true });
      await writeFile(to + ".part", Buffer.from(await res.arrayBuffer()));
      await rename(to + ".part", to);
      done++;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log(`Files: ${list.length} in Supabase, ${done} downloaded, ${skipped} already here.`);
}

const open = (url) => new PrismaClient({ datasourceUrl: url });
function databases() {
  const to = target.DATABASE_URL || stop("DATABASE_URL is missing in .env");
  const from = need("SOURCE_DATABASE_URL");
  if (/supabase\.(co|com)/.test(to)) stop("DATABASE_URL in .env is still Supabase. It must be the new server's database.");
  const place = (u) => { const x = new URL(u); return x.host + x.pathname; };
  if (place(to) === place(from)) stop("both databases are the same.");
  return { from: open(from), to: open(to) };
}

const TABLES = `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname <> '_prisma_migrations' order by 1`;
const LINKS = `select c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent
  from pg_constraint c join pg_namespace n on n.oid = c.connamespace where c.contype = 'f' and n.nspname = 'public'`;

// Order, booking and service-payment numbers count up. The counters must carry on from where they were.
const COUNTERS = `select sequencename as name, coalesce(last_value, 0)::int as last from pg_sequences where schemaname = 'public' order by 1`;

/** Tables in an order where every row's parent is copied before it. */
async function order(db) {
  const left = new Set((await db.$queryRawUnsafe(TABLES)).map((t) => t.name));
  const links = (await db.$queryRawUnsafe(LINKS)).map((l) => ({ child: l.child.replace(/"/g, ""), parent: l.parent.replace(/"/g, "") }));
  const out = [];
  while (left.size) {
    const ready = [...left].filter((t) => !links.some((l) => l.child === t && l.parent !== t && left.has(l.parent)));
    if (!ready.length) stop("tables point at each other in a circle: " + [...left].join(", "));
    for (const t of ready) { out.push(t); left.delete(t); }
  }
  return out;
}

const rowsOf = async (db, t) => (await db.$queryRawUnsafe(`select to_jsonb(x)::text as r from public."${t}" x`)).map((x) => x.r);
const moveLinks = (r) => r.replaceAll(publicPrefix, "/uploads/");
// Sorted keys, so a different column order doesn't matter
const tidy = (v) => (Array.isArray(v) ? v.map(tidy) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, tidy(v[k])])) : v);
const fingerprint = (rows) => createHash("sha256").update(rows.map((r) => JSON.stringify(tidy(JSON.parse(r)))).sort().join("\n")).digest("hex");

async function db() {
  const { from, to } = databases();
  const names = await order(from);
  const here = new Set((await to.$queryRawUnsafe(TABLES)).map((t) => t.name));
  const missing = names.filter((t) => !here.has(t));
  if (missing.length) stop("the new database has no table for: " + missing.join(", ") + ". Run: npx prisma db push");
  for (const t of names) {
    const [{ n }] = await to.$queryRawUnsafe(`select count(*)::int as n from public."${t}"`);
    if (n) stop(`the new database is not empty ("${t}" has ${n} rows). Nothing was changed.`);
  }
  // One snapshot of the old database, so an order placed during the copy can't be half copied
  const { all: data, counters } = await from.$transaction(async (tx) => {
    const all = [];
    for (const t of names) all.push([t, await rowsOf(tx, t)]);
    return { all, counters: await tx.$queryRawUnsafe(COUNTERS) };
  }, { isolationLevel: "RepeatableRead", timeout: 120_000, maxWait: 20_000 });
  // All or nothing
  await to.$transaction(async (tx) => {
    for (const [t, rows] of data)
      if (rows.length) await tx.$executeRawUnsafe(`insert into public."${t}" select * from jsonb_populate_recordset(null::public."${t}", $1::jsonb)`, `[${rows.map(moveLinks).join(",")}]`);
    for (const c of counters)
      if (c.last) await tx.$queryRawUnsafe(`select setval('public."${c.name}"'::regclass, ${Number(c.last)})::int as v`);
  }, { timeout: 120_000, maxWait: 20_000 });
  console.log(`Database: ${data.length} tables, ${data.reduce((n, [, r]) => n + r.length, 0)} rows copied.`);
  await Promise.all([from.$disconnect(), to.$disconnect()]);
}

async function check() {
  const { from, to } = databases();
  let bad = 0, leftovers = 0;
  const used = new Set();
  for (const t of await order(from)) {
    const [a, b] = [await rowsOf(from, t), await rowsOf(to, t)];
    const same = fingerprint(a.map(moveLinks)) === fingerprint(b);
    if (!same) bad++;
    leftovers += b.filter((r) => r.includes("supabase.co")).length;
    for (const r of b) for (const m of r.matchAll(/\/uploads\/([^"?#\\\s)]+)/g)) used.add(decodeURIComponent(m[1]));
    console.log(`${same ? "same     " : "DIFFERENT"} ${t}: ${a.length} / ${b.length}`);
  }
  const [ca, cb] = [await from.$queryRawUnsafe(COUNTERS), await to.$queryRawUnsafe(COUNTERS)];
  const sameCounters = JSON.stringify(ca) === JSON.stringify(cb);
  if (!sameCounters) bad++;
  console.log(`${sameCounters ? "same     " : "DIFFERENT"} counters: ${ca.map((c) => `${c.name}=${c.last}`).join(", ")}`);
  const list = await bucketFiles();
  const wrong = [];
  for (const f of list) if ((await sizeOnDisk(f.name)) !== f.size) wrong.push(f.name);
  const lost = [];
  for (const u of used) if ((await sizeOnDisk(u)) < 0) lost.push(u);
  console.log(`Files: ${list.length} in Supabase, ${wrong.length} missing or different here.`);
  console.log(`Links in the new database: ${used.size} files used, ${lost.length} not found. Rows still pointing to Supabase: ${leftovers}.`);
  if (lost.length) console.log("Not found:", lost.join(", "));
  await Promise.all([from.$disconnect(), to.$disconnect()]);
  if (bad || wrong.length || lost.length || leftovers) stop("the copy is not complete, see above.");
  console.log("ALL GOOD");
}

const step = { files, db, check }[process.argv[2]];
if (!step) stop("say what to do: files, db or check");
await step();
