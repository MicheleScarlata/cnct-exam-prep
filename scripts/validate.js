#!/usr/bin/env node
// Checks every question file listed in questions/index.json.
// Usage: node scripts/validate.js
"use strict";

const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "questions");
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (e) { err(path.relative(process.cwd(), file), e.message); return null; }
}

const index = readJSON(path.join(dir, "index.json"));
if (!index) finish();
if (!Array.isArray(index.files) || index.files.length === 0) err("index.json", '"files" must be a non-empty array');

const onDisk = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json");
for (const f of onDisk) if (!index.files.includes(f)) warnings.push(`${f} is in questions/ but not listed in index.json (it won't be loaded)`);

const ids = new Map();
const topics = {};
let total = 0;

for (const file of index.files || []) {
  const full = path.join(dir, file);
  if (!fs.existsSync(full)) { err(file, "listed in index.json but missing"); continue; }
  const qs = readJSON(full);
  if (!qs) continue;
  if (!Array.isArray(qs)) { err(file, "must contain a JSON array of questions"); continue; }

  qs.forEach((q, i) => {
    const where = `${file} #${i + 1}${q && q.id ? ` (${q.id})` : ""}`;
    if (!q || typeof q !== "object") return err(where, "not an object");
    for (const k of ["id", "source", "topic", "question"]) {
      if (typeof q[k] !== "string" || !q[k].trim()) err(where, `missing or empty "${k}"`);
    }
    if (q.source && !["past", "ai"].includes(q.source)) err(where, `"source" must be "past" or "ai"`);
    if (!Array.isArray(q.options) || q.options.length < 2) err(where, `"options" must have at least 2 entries`);
    else {
      if (q.options.length > 9) err(where, "at most 9 options are supported");
      if (q.options.some((o) => typeof o !== "string" || !o.trim())) err(where, "every option must be a non-empty string");
      const norm = q.options.map((o) => String(o).trim().toLowerCase());
      if (new Set(norm).size !== norm.length) err(where, "duplicate options");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length)
        err(where, `"answer" must be an integer index 0..${q.options.length - 1}`);
    }
    if (q.id) {
      if (ids.has(q.id)) err(where, `duplicate id, also in ${ids.get(q.id)}`);
      else ids.set(q.id, file);
    }
    if (q.verified === false) warnings.push(`${where}: answer not verified`);
    if (!q.explanation) warnings.push(`${where}: no explanation`);
    topics[q.topic] = (topics[q.topic] || 0) + 1;
    total++;
  });
}

finish();

function finish() {
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const e of errors) console.log(`ERROR: ${e}`);
  if (total) {
    console.log(`\n${total} questions in ${(index && index.files || []).length} files`);
    for (const [t, n] of Object.entries(topics).sort()) console.log(`  ${t}: ${n}`);
  }
  console.log(errors.length ? `\n${errors.length} error(s)` : "\nOK");
  process.exit(errors.length ? 1 : 0);
}
