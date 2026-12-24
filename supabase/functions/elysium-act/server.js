// Elysium: the only thing allowed to change a character. Loaded by index.ts (the Supabase Edge Function "elysium-act").
// The browser asks for an action ("hunt the Forest Edge", "drill this skill", "bind this spell"); this function loads the
// player's real row, runs the game's own rules (the same files the site uses, pinned to one commit), and writes the result.
// Players cannot write their rows directly any more (migration-004.sql), so levels, skills, bottlenecks and titles
// can only come from here.
//
// Secrets it reads: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (both provided by Supabase automatically). Optional: TRADE_SALT
// (the trader's secret prices are derived from it; without it, from a hash of the service key).
// Optional, for reading spell descriptions and for Azarius and Pell the trader to talk: LLM_API_KEY, plus LLM_BASE_URL and LLM_MODEL
// (default: Groq's free tier, https://console.groq.com). Without them the rules reader and the physics check still work.
//
// To update the rules after changing the site's game files: put the new commit in ENGINE below and redeploy.
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/world/geo.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-data.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-content.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-sys.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-phys.js";
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-body.js"; // bodies, weak points, study (v11)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-items.js"; // arms and the smithy: load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-arts.js"; // the arts of the hand (v21)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-tech.js"; // techniques (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-trade.js"; // Pell the trader (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-dig.js"; // digging and the pack (v5): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-matter.js"; // what the world is made of (v14)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-lay.js"; // energy put somewhere and kept there (v24): load before elysium-weave.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-weave.js"; // descriptions into parts (v16)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-party.js"; // parties and the Rootwarden (v6): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-moves.js"; // moves of your own design (v6): load before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-camp.js"; // camping, cold and food (v6): load after elysium-dig.js, before elysium-act.js
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-story.js"; // Lastlight: how everyone begins (v22)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-folk.js"; // who lives here (v31)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-realm.js"; // what everyone shares (v25)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-beasts.js"; // new creatures and odd titles (v26)
import "https://cdn.jsdelivr.net/gh/Firikor/Firikor.github.io@a00af3250aac9941d192b951f3f90170c1477297/assets/js/elysium-act.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ACT = globalThis.ELY_ACT, PHYS = globalThis.ELY_PHYS, SYS = globalThis.ELY_SYS, D = globalThis.ELY_DATA;
const ORIGINS = ["https://zebedi.co.uk", "http://zebedi.co.uk", "https://www.zebedi.co.uk", "http://www.zebedi.co.uk", "https://firikor.github.io"];
const AI_PER_HOUR = 30;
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
other energy, and each soul converts only its own magic types: Electromagnetic (light, lightning, illusion), Kinetic (force,
momentum, speed), Thermal (heat and cold), Chemistry (acids, poisons, reactions), Antimatter (annihilation), Healing (rebuilding
flesh, slowly), Manipulation (mana and soul: disrupting, draining, warding), Demon (power paid for with your own life).
Teleporting is godly; time cannot be touched; the dead stay dead; nothing is infinite.`;
async function llm(system, user, tool) {
  const key = Deno.env.get("LLM_API_KEY");
  if (!key) return null;
  const base = Deno.env.get("LLM_BASE_URL") ?? "https://api.groq.com/openai/v1";
  const model = Deno.env.get("LLM_MODEL") ?? "openai/gpt-oss-120b";
  const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 600,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      tools: [{ type: "function", function: tool }], tool_choice: { type: "function", function: { name: tool.name } } }),
  });
  if (!r.ok) throw new Error("model " + r.status);
  const j = await r.json();
  const call = j.choices?.[0]?.message?.tool_calls?.[0];
  return call ? JSON.parse(call.function.arguments) : null;
}
function recipeTool(me) {
  const mine = SYS.schoolsOf(me), mechs = Object.keys(PHYS.MECH).filter((id) => PHYS.MECH[id].schools.some((s) => mine.includes(s)));
  const props = { mech: { type: "string", enum: mechs, description: "what the soul does" }, shape: { type: "string", enum: PHYS.SHAPES } };
  for (const k of Object.keys(PHYS.FIELDS)) props[k] = { type: "number", description: PHYS.FIELDS[k].label + " in " + PHYS.FIELDS[k].unit };
  return { name: "recipe", description: "The physical recipe the description asks for. Use the numbers the player wrote; where they gave none, leave the field out.", parameters: { type: "object", properties: props, required: ["mech"] } };
}
async function readSpell(me, text) {
  const out = await llm(LORE + "\nRead a player's spell description and write down its physical recipe in SI units. Do not judge it; a physics check does that. Use only the mechanisms offered.",
    String(text).slice(0, 600), recipeTool(me));
  if (!out || !PHYS.MECH[out.mech]) return null;
  const r = PHYS.parse(me, text); // start from the rules reader's defaults, then take the model's numbers
  const base = r.mech === out.mech ? r : PHYS.defaults(me, out.mech);
  for (const k of Object.keys(PHYS.FIELDS)) if (typeof out[k] === "number" && isFinite(out[k]) && k in base) base[k] = out[k];
  if (out.shape && PHYS.SHAPES.includes(out.shape)) base.shape = out.shape;
  return base;
}
async function azarius(me, text) {
  const out = await llm(LORE + `\nYou are Azarius, the dragon monk, the one king of the City of Monks. Calm, old, a little dry.
Answer the traveller in one or two short sentences, in character. You cannot give items, levels or powers, and you do not take orders.`,
    `${me.alias} (level ${me.level}, ${SYS.schoolsOf(me).join(" and ")}) says: ${String(text).slice(0, 300)}`,
    { name: "speak", description: "Say one short line in character.", parameters: { type: "object", properties: { line: { type: "string" } }, required: ["line"] } });
  return { line: String(out?.line || "Azarius is silent.").slice(0, 300) };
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
  const key = Deno.env.get("LLM_API_KEY"), TR = globalThis.ELY_TRADE;
  if (!key || !TR?.prompt || !t) return null;
  const base = Deno.env.get("LLM_BASE_URL") ?? "https://api.groq.com/openai/v1";
  const model = Deno.env.get("LLM_MODEL") ?? "openai/gpt-oss-120b";
  const body = { model, temperature: 0.9, max_tokens: 300, messages: TR.prompt(t) };
  if (/gpt-oss/.test(model)) body.reasoning_effort = "low";
  const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(5000),
    headers: { authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  const j = await r.json();
  return TR.cleanLine(j.choices?.[0]?.message?.content, t);
}
async function folkLine(t) { // everyone who is not Pell (v25)
  const base = Deno.env.get("LLM_BASE_URL") ?? "https://api.groq.com/openai/v1", model = Deno.env.get("LLM_MODEL") ?? "openai/gpt-oss-120b", body = { model, temperature: 0.8, max_tokens: 200, messages: globalThis.ELY_REALM.prompt(t) };
  if (/gpt-oss/.test(model)) body.reasoning_effort = "low";
  const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(5000), headers: { authorization: "Bearer " + Deno.env.get("LLM_API_KEY"), "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null; const j = await r.json(), s = String(j.choices?.[0]?.message?.content || "").replace(/[<>*_"“”]/g, "").replace(/\s+/g, " ").trim(); return s.length > 2 && s.length < 260 ? s : null;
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
    if (!ctx.judged && (action === "judge" || action === "attempt" || action === "bind") && !args.recipe && Deno.env.get("LLM_API_KEY") && (await aiAllowed(sb, user.id))) {
      try { ctx.judged = await readSpell(me, args.text || ""); } catch (_) { ctx.judged = null; }
    }

    if (TRADE_ACTS[action]) ctx.tradeSalt = await tradeSalt();
    // v25: the shared record. Two people may change it at once, so it is written only if nobody else has since, and tried again if they have
    const RL = globalThis.ELY_REALM, uses = RL && RL.USES[action];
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
      if (uses) { const q = await sb.from("world").select("value").eq("key", "realm").maybeSingle(); if (q.error) throw new Error(q.error.message); row = q.data; ctx.realm = (row && row.value) || { rev: 0 }; was = JSON.stringify(ctx.realm); }
      const before = ctx.realm && ctx.realm.rev || 0;
      try { out = ACT.run(uses ? structuredClone(orig) : me, action, args, ctx); } catch (e) { await undo(); throw e; }
      if (!uses || JSON.stringify(out.realm) === was) break;
      const mine = await put(out.me); if (!mine.data) return json({ error: "Something else changed your character a moment ago. Try again." }, 409, h); saved = mine;
      out.realm.rev = before + 1;
      const w = row ? await sb.from("world").update({ value: out.realm }).eq("key", "realm").eq("value->>rev", String(before)).select("key") : await sb.from("world").insert({ key: "realm", value: out.realm }).select("key");
      if (!w.error && w.data && w.data.length) { out.res.land = out.realm; break; }
      if (w.error && w.error.code !== "23505") { console.error("the shared world was not saved:", w.error.message); out.res.alone = 1; break; } // what you did still happened to you: only the others do not see it
      if (n >= 4) { await undo(); return json({ error: "Everybody is doing something at once. Try again." }, 409, h); }
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    if (out.nosave) return json({ me, res: out.res }, 200, h);

    if (!saved || uses && !out.res.land) saved = await put(out.me);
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
