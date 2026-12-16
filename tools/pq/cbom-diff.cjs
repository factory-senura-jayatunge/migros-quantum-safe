#!/usr/bin/env node
'use strict';
/**
 * Compares two CycloneDX CBOMs written by migrate-post-quantum's export-cbom.cjs.
 *
 *   node cbom-diff.cjs <previous-cbom.json> <current-cbom.json> [--md <out.md>] [--json <out.json>]
 *
 * Records are matched by their migrate-post-quantum fingerprint. Output lists added,
 * removed and changed records (quantum status, severity, evidence level, primitive,
 * parameters) and counts per quantum status. A regression is an added record whose
 * status is vulnerable, a severity that went up, or a status that moved away from
 * hybrid/post_quantum.
 */
const fs = require('fs');

function records(cbom) {
  const out = new Map();
  for (const c of cbom.components || []) {
    const props = Object.fromEntries((c.properties || []).map((p) => [p.name, p.value]));
    const fps = (c.properties || []).filter((p) => p.name === 'migrate-post-quantum:fingerprint').map((p) => p.value);
    for (const fp of fps) {
      out.set(fp, {
        fingerprint: fp,
        name: c.name,
        primitive: c.cryptoProperties?.algorithmProperties?.primitive ?? c.cryptoProperties?.assetType ?? 'unknown',
        parameters: c.cryptoProperties?.algorithmProperties?.parameterSetIdentifier ?? '',
        status: props['migrate-post-quantum:quantum-status'] ?? 'unknown',
        severity: props[`migrate-post-quantum:severity:${fp}`] ?? 'none',
        evidence: props[`migrate-post-quantum:evidence-level:${fp}`] ?? 'unknown',
        locations: (c.evidence?.occurrences || []).length,
      });
    }
  }
  return out;
}

const RANK = { none: 0, informational: 0, low: 1, medium: 2, high: 3 };
const SAFE = new Set(['hybrid', 'post_quantum', 'not_affected']);

function diff(prev, cur) {
  const added = [], removed = [], changed = [], regressions = [];
  for (const [fp, r] of cur) {
    const p = prev.get(fp);
    if (!p) {
      added.push(r);
      if (!SAFE.has(r.status) && r.status !== 'unknown') regressions.push({ fingerprint: fp, reason: `new ${r.status} record (${r.severity})` });
      continue;
    }
    const fields = ['status', 'severity', 'evidence', 'primitive', 'parameters'].filter((k) => p[k] !== r[k]);
    if (fields.length) {
      changed.push({ fingerprint: fp, name: r.name, changes: Object.fromEntries(fields.map((k) => [k, [p[k], r[k]]])) });
      if ((RANK[r.severity] ?? 0) > (RANK[p.severity] ?? 0)) regressions.push({ fingerprint: fp, reason: `severity ${p.severity} -> ${r.severity}` });
      if (SAFE.has(p.status) && !SAFE.has(r.status)) regressions.push({ fingerprint: fp, reason: `status ${p.status} -> ${r.status}` });
    }
  }
  for (const [fp, p] of prev) if (!cur.has(fp)) removed.push(p);
  const count = (m) => [...m.values()].reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
  return { previous_total: prev.size, current_total: cur.size, by_status: { previous: count(prev), current: count(cur) }, added, removed, changed, regressions };
}

function markdown(d, a, b) {
  const row = (r) => `| ${r.name} | ${r.primitive} | ${r.status} | ${r.severity} | ${r.evidence} | \`${r.fingerprint}\` |`;
  const head = '| Name | Primitive | Status | Severity | Evidence | Fingerprint |\n|---|---|---|---|---|---|';
  const statuses = [...new Set([...Object.keys(d.by_status.previous), ...Object.keys(d.by_status.current)])].sort();
  return [
    `# CBOM diff`, '', `Previous: \`${a}\` (${d.previous_total} records). Current: \`${b}\` (${d.current_total} records).`, '',
    `**Regressions: ${d.regressions.length}.** Added ${d.added.length}, removed ${d.removed.length}, changed ${d.changed.length}.`, '',
    '| Quantum status | Previous | Current |', '|---|---|---|',
    ...statuses.map((s) => `| ${s} | ${d.by_status.previous[s] || 0} | ${d.by_status.current[s] || 0} |`), '',
    '## Regressions', '', ...(d.regressions.length ? d.regressions.map((r) => `- \`${r.fingerprint}\`: ${r.reason}`) : ['None.']), '',
    '## Added', '', ...(d.added.length ? [head, ...d.added.map(row)] : ['None.']), '',
    '## Removed', '', ...(d.removed.length ? [head, ...d.removed.map(row)] : ['None.']), '',
    '## Changed', '', ...(d.changed.length ? d.changed.map((c) => `- ${c.name} \`${c.fingerprint}\`: ${Object.entries(c.changes).map(([k, [x, y]]) => `${k} ${x} -> ${y}`).join('; ')}`) : ['None.']), '',
  ].join('\n');
}

function main() {
  const [a, b] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  if (!a || !b) { console.error('usage: cbom-diff.cjs <previous> <current> [--md out.md] [--json out.json]'); process.exit(2); }
  const opt = (n) => { const i = process.argv.indexOf(n); return i === -1 ? null : process.argv[i + 1]; };
  const d = diff(records(JSON.parse(fs.readFileSync(a, 'utf8'))), records(JSON.parse(fs.readFileSync(b, 'utf8'))));
  const md = markdown(d, a, b);
  if (opt('--md')) fs.writeFileSync(opt('--md'), md + '\n');
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(d, null, 2) + '\n');
  if (!opt('--md') && !opt('--json')) console.log(md);
  console.log(`cbom-diff: ${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed, ${d.regressions.length} regressions`);
}

if (require.main === module) main();
module.exports = { records, diff, markdown };
