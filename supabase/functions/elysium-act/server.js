// Elysium: the only thing allowed to change a character. Loaded by index.ts (the Supabase Edge Function "elysium-act").
// The browser asks for an action ("hunt the Forest Edge", "drill this skill", "bind this spell"); this function loads the
// player's real row, runs the game's own rules (the same files the site uses, pinned to one commit), and writes the result.
// Players cannot write their rows directly any more (migration-004.sql), so levels, skills, bottlenecks and titles
// can only come from here.
//
// Secrets it reads: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (both provided by Supabase automatically). Optional: TRADE_SALT
// (the trader's secret prices are derived from it; without it, from a hash of the service key).
// Optional, for reading spell descriptions and for Azarius and Pell the trader to talk: LLM_API_KEY, plus LLM_BASE_URL, LLM_MODEL and LLM_MODEL_TALK
// (default: Groq's free tier, https://console.groq.com). Without them the rules reader and the physics check still work.
//
// To update the rules after changing the site's game files: put the new commit in ENGINE below and redeploy.
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/world/geo.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-data.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-content.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-sys.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-phys.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-body.js"; // bodies, weak points, study (v11)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-insight.js"; // knowing why it works (v32): load after elysium-body.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-items.js"; // arms and the smithy: load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-arts.js"; // the arts of the hand (v21)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-tech.js"; // techniques (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-trade.js"; // Pell the trader (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-dig.js"; // digging and the pack (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-matter.js"; // what the world is made of (v14)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-work.js"; // what the world is made of (v14)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-field.js"; // what the world is made of (v14)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-lay.js"; // energy put somewhere and kept there (v24): load before elysium-weave.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-weave.js"; // descriptions into parts (v16)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-meet.js"; // where two kinds of magic meet (v33)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-party.js"; // parties and the Rootwarden (v6): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-moves.js"; // moves of your own design (v6): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-camp.js"; // camping, cold and food (v6): load after elysium-dig.js, before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-story.js"; // Lastlight: how everyone begins (v22)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-folk.js"; // who lives here (v31)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-realm.js"; // what everyone shares (v25)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-beasts.js"; // new creatures and odd titles (v26)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-lands.js"; // the wide world: its beasts, kings and people (v33)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@710700bbf2ea8156a816debb7a755c1c10d7ea14/assets/js/elysium-act.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ACT = globalThis.ELY_ACT, PHYS = globalThis.ELY_PHYS, SYS = globalThis.ELY_SYS, D = globalThis.ELY_DATA;
const ORIGINS = ["https://zebedi.co.uk", "http://zebedi.co.uk", "https://www.zebedi.co.uk", "http://www.zebedi.co.uk", "https://firikor.github.io"];
const AI_PER_HOUR = 60;
const CAMP_HOST = { campRest: 1, cook: 1 }; // v6-camp
// the columns this function may write; everything else on the row stays as it is
const WRITABLE = ["xp", "level", "kit", "masteries", "skills", "school2", "stats", "wins", "losses", "manicules", "last_venture"];

function cors(origin) {
  const ok = origin && (ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    "access-control-allow-origin": ok ? origin : ORIGINS[0],
    "access-control-allow-headers": "authorization, content-type, apikey, x-client-info",
    "access-control-allow-methods": "POST, OPTIONS",
    "content-type": "application/json",
    "vary": "origin",
  };
}
const json = (o, status, h) => new Response(JSON.stringify(o), { status, headers: h });
function aliasOf(email) { // accounts are made as e<hex of the alias>@elysium.zebedi.co.uk
  const m = /^e([0-9a-f]+)@elysium\.zebedi\.co\.uk$/.exec(String(email || "").toLowerCase());
  if (!m) return null;
  const bytes = m[1].match(/../g).map((x) => parseInt(x, 16));
  try { return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)); } catch { return null; }
}

/* ───── the optional language model: it only turns words into a recipe; physics decides ───── */
const LORE = `Elysium: souls are extra-dimensional objects; a brain is a conduit to one. A soul converts ambient manicules into
other energy, and each soul converts only its own magic types: Electromagnetic (light and pictures made of it; for mer-folk only, also lightning, which is electrons carried away from where they belong, the voltage growing with the distance, until the air tears and they rush back and all is neutral), Kinetic (force,
momentum, speed), Thermal (heat and cold), Chemistry (acids, poisons, reactions), Antimatter (annihilation), Healing (a soul remembers
the shape of its body and hangs on it by a tie: drawn down into the body and held still, it brings the body back to that shape), Manipulation (mana and soul: filling, draining, shaking, holding, pulling a soul from its body), Demon (power paid for with your own life).
Teleporting is godly; time cannot be touched; the dead stay dead; nothing is infinite.`;
/* v32: one way of asking a model. Spells and explanations go to the larger one, talk to the smaller, and each stands in for the other when it is busy
   (on Groq's free tier every model has its own daily allowance). Null if there is no key, or nobody is free: the plain rules answer instead */
const BIG = () => Deno.env.get("LLM_MODEL") ?? "openai/gpt-oss-120b", SMALL = () => Deno.env.get("LLM_MODEL_TALK") ?? "openai/gpt-oss-20b";
async function ask(messages, o = {}) {
  const key = Deno.env.get("LLM_API_KEY"); if (!key) return null;
  const url = (Deno.env.get("LLM_BASE_URL") ?? "https://api.groq.com/openai/v1").replace(/\/$/, "") + "/chat/completions";
  for (const model of [...new Set(o.small ? [SMALL(), BIG()] : [BIG(), SMALL()])]) {
    const body = { model, messages, temperature: o.temperature ?? 0.2, max_tokens: o.max ?? 700 }; if (/gpt-oss/.test(model)) body.reasoning_effort = "low"; if (o.json) body.response_format = { type: "json_object" };
    try {
      const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(o.ms ?? 6000), headers: { authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) { console.warn("model", model, r.status, (await r.text()).slice(0, 200)); continue; }
      const t = String((await r.json()).choices?.[0]?.message?.content || ""); if (!t.trim()) continue;
      if (!o.json) return t; const m = t.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]);
    } catch (e) { console.warn("model", model, String(e?.message || e).slice(0, 120)); }
  }
  return null;
}
const clean = (t, n) => String(t || "").replace(/[<>*_`]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
/* what a spell's words mean. The same words are only ever read once: the reading is kept, and fitted to each soul that says them */
const READ = new Map();
async function readKey(text) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(globalThis.ELY_WEAVE.words(text))); return "read:" + [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function readWeave(sb, uid, text) {
  const WV = globalThis.ELY_WEAVE, key = await readKey(text); if (READ.has(key)) return READ.get(key);
  try { const q = await sb.from("world").select("value").eq("key", key).maybeSingle(); if (q.data?.value?.parts) { READ.set(key, q.data.value); return q.data.value; } } catch (_) { /* read it afresh */ }
  if (!Deno.env.get("LLM_API_KEY") || !(await aiAllowed(sb, uid))) return null;
  const o = await ask([{ role: "system", content: WV.teach() }, { role: "user", content: String(text).slice(0, 500) }], { json: true, max: 900, ms: 9000 });
  if (!o || !Array.isArray(o.parts)) return null;
  const v = { parts: o.parts.slice(0, 6), when: WV.WHEN && WV.WHEN[o.when] ? o.when : undefined, means: clean(o.means, 200), note: clean(o.note, 200) }; READ.set(key, v); if (READ.size > 500) READ.delete(READ.keys().next().value);
  try { await sb.from("world").upsert({ key, value: v }); } catch (_) { /* it can be read again */ }
  return v;
}
async function azarius(me, text) {
  const t = await ask([{ role: "system", content: LORE + `\nYou are Azarius, the dragon monk, the one king of the City of Monks. Calm, old, a little dry.
Answer the traveller in one or two short sentences, in character. You cannot give items, levels or powers, and you do not take orders.` },
    { role: "user", content: `${me.alias} (level ${me.level}, ${SYS.schoolsOf(me).join(" and ")}) says: ${String(text).slice(0, 300)}` }], { temperature: 0.7, max: 300 });
  return { line: clean(t, 300) || "Azarius is silent." };
}
/* ───── Pell the trader's voice: the game decided the numbers; the model only says them in character ───── */
const TRADE_ACTS = { haggle: 1, deal: 1, buy: 1, sell: 1, walkAway: 1, chat: 1 }, TRADE_TALK = { haggle: 1, deal: 1, chat: 1 }; // TALK: worth a model call
let tradeSaltV = null;
async function tradeSalt() { // his secret limits are derived from this, so they never sit on the row the browser can read
  if (tradeSaltV != null) return tradeSaltV;
  const s = Deno.env.get("TRADE_SALT") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEYS") || "";
  if (!s) return (tradeSaltV = "");
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("elysium-trade|" + s));
  return (tradeSaltV = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32));
}
async function traderLine(t) {
  const TR = globalThis.ELY_TRADE; if (!TR?.prompt || !t) return null;
  const l = await ask(TR.prompt(t), { small: true, temperature: 0.9, max: 400, ms: 5000 }); return l ? TR.cleanLine(l, t) : null;
}
async function folkLine(t) { // everyone who is not Pell (v25)
  const l = clean(String(await ask(globalThis.ELY_REALM.prompt(t), { small: true, temperature: 0.7, max: 400, ms: 5000 }) || "").replace(/["“”]/g, ""), 320); return l.length > 2 && l.length < 300 ? l : null;
}
async function aiAllowed(sb, uid) {
  const since = new Date(Date.now() - 3600e3).toISOString();
  const q = await sb.from("judge_calls").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("at", since);
  if ((q.count ?? 0) >= AI_PER_HOUR) return false;
  await sb.from("judge_calls").insert({ user_id: uid });
  return true;
}

/* ───── the handler ───── */
export async function handle(req, sb) {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return json({ error: "POST only." }, 405, h);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const u = token ? await sb.auth.getUser(token) : null;
  const user = u?.data?.user;
  if (!user) return json({ error: "Sign in first." }, 401, h);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request." }, 400, h); }
  const action = String(body?.action || ""), args = body?.args && typeof body.args === "object" ? body.args : {};

  try {
    if (action === "create") {
      const alias = aliasOf(user.email);
      if (!alias) return json({ error: "This account has no alias." }, 400, h);
      const have = await sb.from("characters").select("id").eq("id", user.id).maybeSingle();
      if (have.data) return json({ error: "You already have a character." }, 409, h);
      const row = ACT.create(user.id, alias, { species: args.pick?.species, look: args.pick?.look }); // where you are from and what magic you have are not choices (v28)
      const ins = await sb.from("characters").insert(row).select().single();
      if (ins.error) return json({ error: /duplicate|unique/.test(ins.error.message) ? "That name is taken." : ins.error.message }, 400, h);
      return json({ me: ins.data, res: {} }, 200, h);
    }

    const q = await sb.from("characters").select("*").eq("id", user.id).maybeSingle();
    if (q.error) throw new Error(q.error.message);
    if (!q.data) return json({ error: "No character yet." }, 404, h);
    const me = q.data;
    ACT.guard(me);
    const rev = me.kit?.rev ?? null;

    if (action === "perish") { // died in the tutorial (v26): the login goes, and the character with it (on delete cascade). Only ever your own, and only while the rules say you are still in it
      if (!globalThis.ELY_STORY.mortal(me)) return json({ error: "It was not your time." }, 400, h);
      const d = await sb.auth.admin.deleteUser(user.id); if (d.error) throw new Error(d.error.message);
      return json({ me: null, res: { gone: 1 } }, 200, h);
    }

    if (action === "speak") {
      if (!Deno.env.get("LLM_API_KEY")) return json({ error: "Azarius is in meditation." }, 503, h);
      if (!(await aiAllowed(sb, user.id))) return json({ error: "Azarius has said enough for this hour." }, 429, h);
      return json({ me, res: await azarius(me, args.text) }, 200, h);
    }

    if (action === "read") { // v32: what do these words mean, for this soul? Nothing is cast and nothing is written on the character
      if (!Deno.env.get("LLM_API_KEY")) return json({ me, res: { off: 1 } }, 200, h);
      const text = String(args.text || "").slice(0, 500), v = text.trim().length > 3 ? await readWeave(sb, user.id, text) : null; if (!v) return json({ me, res: { busy: 1 } }, 200, h);
      return json({ me, res: { recipe: globalThis.ELY_WEAVE.build(me, v), means: v.means, note: v.note } }, 200, h);
    }

    const w = await sb.from("world").select("value").eq("key", "storms").maybeSingle();
    const ctx = { now: Date.now(), world: (w.data && w.data.value) || { count: 0 } };
    if (ACT.ACTIONS_WITH_ROSTER[action]) {
      const r = await sb.from("characters").select("*").limit(2000);
      ctx.roster = (r.data || []).map((c) => ACT.guard(c));
    }
    if (action === "duel" || (action === "engage" && args.kind === "duel") || (CAMP_HOST[action] && args.foe != null)) { // v6-camp: resting or cooking at someone else's camp reads their camp from their row
      const f = await sb.from("characters").select("*").eq("id", String(args.foe || "")).maybeSingle();
      ctx.foe = f.data ? ACT.guard(f.data) : null;
    }
    // other characters an action reads (parties: elysium-party.js names them). Read-only: only the caller's row is written.
    const rowsFn = globalThis.ELY_ACT_ROWS && globalThis.ELY_ACT_ROWS[action];
    if (rowsFn) {
      const ids = rowsFn(me, args).map(String).slice(0, 10);
      ctx.rows = {};
      if (ids.length) { const r = await sb.from("characters").select("*").in("id", ids); (r.data || []).forEach((c) => { ctx.rows[c.id] = ACT.guard(c); }); }
    }
    if ((action === "judge" || action === "attempt" || action === "bind") && !args.recipe && args.text) { // someone has made this before: no need to read it again
      try { const WV = globalThis.ELY_WEAVE, w = WV.words(args.text), hit = w.length > 2 ? await sb.from("world").select("value").like("key", "skill:%").contains("value", { words: [w] }).limit(5) : null, e = WV.find((hit?.data || []).map((x) => x.value), args.text); if (e) ctx.judged = WV.fit(me, e); } catch (_) { /* read it afresh */ }
    }
    if (!ctx.judged && (action === "judge" || action === "attempt" || action === "bind") && !args.recipe && args.text) {
      try { const v = await readWeave(sb, user.id, args.text); ctx.judged = v && globalThis.ELY_WEAVE.build(me, v); } catch (_) { ctx.judged = null; }
    }
    if (action === "why" && Deno.env.get("LLM_API_KEY") && globalThis.ELY_INSIGHT.next(me, String(args.f || ""))) { // has the player really said why it works?
      try { if (await aiAllowed(sb, user.id)) { const o = await ask(globalThis.ELY_INSIGHT.prompt(me, args.f, String(args.text || "")), { json: true, max: 500, temperature: 0 }); if (o) ctx.grasped = { got: Array.isArray(o.got) ? o.got.map(String) : [], nudge: clean(o.nudge, 180) }; } } catch (_) { /* the plain rules */ }
    }

    if (TRADE_ACTS[action]) ctx.tradeSalt = await tradeSalt();
    // v25: the shared record. Two people may change it at once, so it is written only if nobody else has since, and tried again if they have
    const RL = globalThis.ELY_REALM, uses = RL && RL.USES[action], page = uses && RL.sheet ? RL.sheet(action, args) : "realm"; // v33: outside the valley, a sheet to a country
    let out = null, cur = rev, saved = null;
    const put = async (m) => { // your own row, only if nothing else of yours has changed it since
      m.kit.rev = (cur || 0) + 1; const patch = {}; for (const col of WRITABLE) if (col in m) patch[col] = m[col];
      let up = sb.from("characters").update(patch).eq("id", user.id); up = cur == null ? up.is("kit->>rev", null) : up.eq("kit->>rev", String(cur));
      const q = await up.select().maybeSingle(); if (q.error) throw new Error(q.error.message); if (q.data) cur = m.kit.rev; return q;
    };
    // yours is written first and the shared record second, so one player asking twice at once can never be paid twice; if the second fails, yours is put back
    const orig = uses ? structuredClone(me) : null, undo = async () => { if (saved) await put(structuredClone(orig)); };
    for (let n = 0; ; n++) {
      let was = "", row = null;
      if (uses) { const q = await sb.from("world").select("value").eq("key", page).maybeSingle(); if (q.error) throw new Error(q.error.message); row = q.data; ctx.realm = (row && row.value) || { rev: 0 }; was = JSON.stringify(ctx.realm); }
      const before = ctx.realm && ctx.realm.rev || 0;
      try { out = ACT.run(uses ? structuredClone(orig) : me, action, args, ctx); } catch (e) { await undo(); throw e; }
      if (!uses || JSON.stringify(out.realm) === was) break;
      const mine = await put(out.me); if (!mine.data) return json({ error: "Something else changed your character a moment ago. Try again." }, 409, h); saved = mine;
      out.realm.rev = before + 1;
      const w = row ? await sb.from("world").update({ value: out.realm }).eq("key", page).eq("value->>rev", String(before)).select("key") : await sb.from("world").insert({ key: page, value: out.realm }).select("key");
      if (!w.error && w.data && w.data.length) { if (page === "realm") out.res.land = out.realm; else out.res.sheet = { key: page, value: out.realm }; break; }
      if (w.error && w.error.code !== "23505") { console.error("the shared world was not saved:", w.error.message); out.res.alone = 1; break; } // what you did still happened to you: only the others do not see it
      if (n >= 4) { await undo(); return json({ error: "Everybody is doing something at once. Try again." }, 409, h); }
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    if (out.nosave) return json({ me, res: out.res }, 200, h);

    if (!saved || uses && !out.res.land && !out.res.sheet) saved = await put(out.me);
    if (!saved.data) return json({ error: "Something else changed your character a moment ago. Try again." }, 409, h);
    if ((action === "bind" || action === "attempt") && out.res?.spell?.recipe) { // the book of skills (v18): one row of the world table for each kind of skill
      try { const WV = globalThis.ELY_WEAVE, key = WV.bookKey(out.res.spell.recipe), p = await sb.from("world").select("value").eq("key", key).maybeSingle(); const page = WV.entry(p.data?.value, saved.data, out.res.spell), wr = await sb.from("world").upsert({ key, value: page }); if (wr.error) throw wr.error; out.res.page = page; } catch (e) { console.error("book", e); /* the skill is made either way */ }
    }
    if (TRADE_TALK[action] && out.res?.talk && Deno.env.get("LLM_API_KEY")) { // his line, if a model is free to write it; else the scripted one stands
      try { if (await aiAllowed(sb, user.id)) { const line = await traderLine(out.res.talk); if (line) out.res.line = line; } } catch (_) { /* scripted */ }
    }
    if (action === "say" && out.res?.talkTo && !out.res.talkTo.keep && Deno.env.get("LLM_API_KEY")) { // their own voice, if a model is free; the game has already decided what it means
      try { if (await aiAllowed(sb, user.id)) { const line = await folkLine(out.res.talkTo); if (line) out.res.line = line; } } catch (_) { /* scripted */ }
    }
    if (out.res) delete out.res.talkTo; // what they know is theirs
    return json({ me: saved.data, res: out.res }, 200, h);
  } catch (e) {
    if (e && e.game) { console.warn(action, "refused:", e.message); return json({ error: e.message }, 400, h); } // the log says why (v31)
    console.error(e);
    return json({ error: "The realm stumbled. Try again." }, 500, h);
  }
}

if (!globalThis.__ELY_TEST) {
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) { try { const o = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); key = o.default ?? Object.values(o)[0]; } catch (_) { /* none */ } }
  const sb = createClient(Deno.env.get("SUPABASE_URL"), key, { auth: { persistSession: false, autoRefreshToken: false } });
  Deno.serve((req) => handle(req, sb));
}
