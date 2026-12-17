#!/usr/bin/env node
'use strict';
/**
 * Post-quantum guardrail. Fails a pull request that adds a new use of
 * quantum-vulnerable public-key cryptography (RSA, ECDSA, ECDH, EdDSA, DH, DSA)
 * unless an unexpired entry in pq/risk-log.yaml accepts it.
 *
 *   node tools/pq/guardrail.cjs --base <sha>          check added lines of base...HEAD
 *   node tools/pq/guardrail.cjs --write-baseline      record every current use (hashed)
 *   [--skill-dir <dir>]  use a local migrate-post-quantum skill instead of the pinned download
 *   [--today YYYY-MM-DD] override today's date (tests)
 *
 * Candidates come from the migrate-post-quantum scanner at a pinned commit plus
 * the extra rules in tools/pq/rules.json. A candidate is a place to review, not a
 * finding. The baseline stores only SHA-256 hashes, never locations or terms.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const HERE = path.join(ROOT, 'tools', 'pq');
const VULNERABLE = new Set(['RSA', 'ECDSA', 'ECDH', 'EdDSA', 'DH', 'DSA']);
const EXCLUDE = [/^pq\//, /^tools\/pq\//, /\.md$/i];

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1] ?? true;
}
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const excluded = (f) => EXCLUDE.some((re) => re.test(f));

async function skillDir() {
  const local = arg('--skill-dir');
  if (local) return local;
  const pin = JSON.parse(fs.readFileSync(path.join(HERE, 'skill-pin.json'), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-skill-'));
  for (const [file, expected] of Object.entries(pin.files)) {
    const url = `https://raw.githubusercontent.com/${pin.repository}/${pin.commit}/${pin.path}/${file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download failed ${res.status}: ${url}`);
    const body = Buffer.from(await res.arrayBuffer());
    if (sha256(body) !== expected) throw new Error(`checksum mismatch for ${file}`);
    fs.writeFileSync(path.join(dir, file), body);
  }
  return dir;
}

function scan(skill, dir) {
  const out = path.join(os.tmpdir(), `pq-candidates-${process.pid}.json`);
  execFileSync(process.execPath, [path.join(skill, 'scan-crypto.cjs'), dir, '--out', out, '--max-per-file', '100000'], { stdio: 'ignore' });
  return JSON.parse(fs.readFileSync(out, 'utf8')).candidates;
}

function ruleHits(rel, text) {
  const rules = JSON.parse(fs.readFileSync(path.join(HERE, 'rules.json'), 'utf8')).rules;
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const r of rules) {
      if (r.files && !new RegExp(r.files).test(rel)) continue;
      const m = new RegExp(r.regex).exec(line);
      if (m) hits.push({ pattern: r.id, family: r.family, file: rel, line: i + 1, text: `[match] ${m[0].trim().slice(0, 60)}` });
    }
  });
  return hits;
}

/** Vulnerable-family candidates in the given files (paths relative to ROOT). */
async function findUses(files) {
  const skill = await skillDir();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-tree-'));
  const contents = {};
  for (const f of files) {
    const src = path.join(ROOT, f);
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) continue;
    fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true });
    fs.copyFileSync(src, path.join(tmp, f));
    contents[f] = fs.readFileSync(src, 'utf8');
  }
  const uses = scan(skill, tmp).filter((c) => VULNERABLE.has(c.family) && contents[c.file] !== undefined);
  for (const f of Object.keys(contents)) uses.push(...ruleHits(f, contents[f]));
  const seen = new Set();
  return uses.filter((u) => {
    const line = contents[u.file].split('\n')[u.line - 1] ?? '';
    u.fingerprint = sha256(`${u.file}\0${u.family}\0${line.trim().replace(/\s+/g, ' ')}`);
    const key = `${u.fingerprint}:${u.line}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseRiskLog() {
  const file = path.join(ROOT, 'pq', 'risk-log.yaml');
  if (!fs.existsSync(file)) return [];
  const risks = [];
  let cur = null;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.replace(/\s+#.*$/, '');
    const item = /^\s*-\s+(\w+):\s*(.*)$/.exec(line);
    const field = /^\s{4,}(\w+):\s*(.*)$/.exec(line);
    const m = item || field;
    if (!m) continue;
    if (item) risks.push((cur = {}));
    if (!cur) continue;
    let v = m[2].trim();
    if (v.startsWith('[')) v = v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    else v = v.replace(/^["']|["']$/g, '');
    cur[m[1]] = v;
  }
  return risks;
}

const globRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*')}$`);

function addedLines(base) {
  const diff = git('diff', '--unified=0', '--no-color', '--diff-filter=AMR', `${base}...HEAD`);
  const added = {};
  let file = null;
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) file = l.startsWith('+++ b/') ? l.slice(6) : null;
    const h = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (h && file) {
      const start = +h[1];
      const n = h[2] === undefined ? 1 : +h[2];
      (added[file] ??= new Set());
      for (let i = 0; i < n; i++) added[file].add(start + i);
    }
  }
  return added;
}

function summary(md) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}

async function main() {
  const today = arg('--today') || new Date().toISOString().slice(0, 10);
  if (arg('--write-baseline')) {
    const files = git('ls-files').split('\n').filter((f) => f && !excluded(f));
    const uses = await findUses(files);
    const hashes = [...new Set(uses.map((u) => u.fingerprint))].sort();
    fs.writeFileSync(path.join(ROOT, 'pq', 'baseline.json'), JSON.stringify({ generated: today, count: hashes.length, fingerprints: hashes }, null, 2) + '\n');
    console.log(`baseline: ${hashes.length} fingerprints`);
    return;
  }
  const base = arg('--base');
  if (!base || base === true) throw new Error('--base <sha> is required');
  const baseline = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'pq', 'baseline.json'), 'utf8')).fingerprints);
  const risks = parseRiskLog();
  const expired = risks.filter((r) => r.expires && r.expires < today);
  for (const r of expired) console.log(`::warning file=pq/risk-log.yaml::${r.id} expired on ${r.expires} (owner ${r.owner}, ticket ${r.ticket}); renew or remediate`);

  const added = addedLines(base);
  const files = Object.keys(added).filter((f) => !excluded(f));
  const uses = (await findUses(files)).filter((u) => added[u.file]?.has(u.line));
  const blocked = [];
  const accepted = [];
  for (const u of uses) {
    if (baseline.has(u.fingerprint)) continue;
    const risk = risks.find((r) => (r.paths || []).some((p) => globRe(p).test(u.file)) && (r.families || []).includes(u.family));
    if (risk && risk.expires >= today) accepted.push({ ...u, risk: risk.id });
    else blocked.push({ ...u, risk: risk ? `${risk.id} (expired ${risk.expires})` : null });
  }
  for (const u of accepted) console.log(`::notice file=${u.file},line=${u.line}::${u.family} use accepted by ${u.risk}`);
  for (const u of blocked) {
    console.log(`::error file=${u.file},line=${u.line}::New ${u.family} use (${u.text.replace('[match] ', '')}) without a valid accepted risk${u.risk ? `; ${u.risk}` : ''}. Use a post-quantum or hybrid option, or add an entry to pq/risk-log.yaml (owner, ticket, expiry; reviewed by team-security-pki).`);
  }
  summary(`### Post-quantum guardrail\n\n- Quantum-vulnerable uses on added lines: ${uses.length}\n- Already known (baseline): ${uses.length - blocked.length - accepted.length}\n- Accepted by risk log: ${accepted.length}\n- **Blocked: ${blocked.length}**\n- Expired risk acceptances: ${expired.map((r) => r.id).join(', ') || 'none'}\n`);
  console.log(`guardrail: ${uses.length} vulnerable-family uses on added lines, ${accepted.length} accepted, ${blocked.length} blocked`);
  if (blocked.length) process.exit(1);
}

main().catch((e) => {
  console.error(`guardrail error: ${e.message}`);
  process.exit(2);
});
