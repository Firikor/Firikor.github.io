// Proves every bound spell in Elysium with Lean. Runs on GitHub (see .github/workflows/lean.yml).
// Reads the characters (public, with the anon key in _config.yml), writes one Lean file per new spell,
// asks Lean to check it, and records the result in assets/data/proofs.json, which the game reads.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../assets/js/elysium-phys.js');
const PHYS = globalThis.ELY_PHYS;

const cfg = fs.readFileSync('_config.yml', 'utf8');
const val = (k) => (cfg.match(new RegExp('^' + k + ':\\s*"?([^"\\n]+)"?', 'm')) || [])[1];
const url = val('supabase_url'), key = val('supabase_anon_key');
const OUT = 'assets/data/proofs.json';
const proofs = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

let rows = [];
if (url && key) {
  const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/characters?select=alias,kit', { headers: { apikey: key, authorization: 'Bearer ' + key } });
  if (!r.ok) throw new Error('could not read characters: ' + r.status);
  rows = await r.json();
}
const todo = [];
for (const row of rows) for (const sp of ((row.kit || {}).forged || [])) {
  const lf = PHYS.leanForm(sp); if (!lf || proofs[lf.key]) continue;
  todo.push({ lf, name: sp.name, alias: row.alias });
}
console.log(rows.length + ' souls, ' + todo.length + ' new spells to prove');
fs.mkdirSync('lean/Proofs', { recursive: true });
let changed = false;
for (const t of todo) {
  const file = 'Proofs/S_' + t.lf.key + '.lean';
  fs.writeFileSync('lean/' + file, 'import Elysium.Spell\nopen Elysium\n\n/-- ' + t.name.replace(/-\//g, '') + ', bound by ' + t.alias.replace(/-\//g, '') + ' -/\ntheorem spell_' + t.lf.key + ' : ' + t.lf.statement + ' := by decide\n');
  let ok = true, why = '';
  try { execFileSync('lake', ['env', 'lean', file], { cwd: 'lean', stdio: 'pipe', timeout: 120000 }); }
  catch (e) { ok = false; why = String(e.stderr || e.message).slice(0, 400); }
  proofs[t.lf.key] = { ok, statement: t.lf.statement, spell: t.name, by: t.alias, at: new Date().toISOString(), lean: fs.readFileSync('lean/lean-toolchain', 'utf8').trim(), ...(ok ? {} : { why }) };
  console.log((ok ? 'proved  ' : 'REFUSED ') + t.lf.key + '  ' + t.lf.statement);
  changed = true;
}
if (changed || !fs.existsSync(OUT)) fs.writeFileSync(OUT, JSON.stringify(proofs, null, 1) + '\n');
