# zebedi.co.uk

## Write a blog post

1. Open the `_posts` folder on GitHub and click **Add file → Create new file**.
2. Name it `YYYY-MM-DD-your-title.md`, for example `2026-12-20-first-term.md`.
3. Paste this at the top, then write underneath in Markdown:

```
---
title: My post title
description: One line that shows under the title.
---

Your writing here.
```

4. Click **Commit changes**. It's live about a minute later.

## Write for the AI terminal page

Same steps, but create the file in the `ai/_posts` folder instead. It appears on zebedi.co.uk/ai/ in the hacker style.

## Write a story

Same steps, in the `stories/_posts` folder. Stories are listed on zebedi.co.uk/stories/.

## Write for the future page

Same steps, in the `future/_posts` folder. The newest post shows in full on zebedi.co.uk/future/ and older ones are listed under it. Change `full: 1` in `future/index.md` to show more in full. To show an AI terminal post there too, put `categories: [ai, future]` at the top of it.

## Edit other pages

| What | File |
|---|---|
| Cambridge / degree page | `cambridge/index.md` |
| Professional, future, games, hobbies, learning pages | `professional/index.md`, `future/index.md`, `games/index.md`, `hobbies/index.md`, `learning/index.md` |
| Stories page intro | `stories/index.md` |
| Public log on the agent tunnel | `_data/agent_log.yml` |
| "Now" box on the home page | `_data/now.yml` |
| Line under your name on the home page | `intro` in `_config.yml` |
| Email + message form key | `_config.yml` |

Games, hobbies, stories and Cambridge are hidden from the menus while they're empty. They appear by themselves once you write something in their file (or, for stories, add a story).

## Images

Upload images into an `assets/img` folder (Add file → Upload files), then use `![description](/assets/img/photo.jpg)` in a post.

## Messages and feedback

The contact page and the "feedback ✦" button send to your inbox through [Web3Forms](https://web3forms.com). Put your access key in `web3forms_key` in `_config.yml`.

## Elysium (the hidden world)

Spam-click the home page until it cracks and shatters, and you fall into zebedi.co.uk/elysium/.

Until it's connected, Elysium runs in **offline mode**: each visitor's characters and guild posts stay in their own browser. To make it shared (real accounts, one roster, one guild):

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste everything from `supabase/schema.sql`, and click **Run**.
3. Go to **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email".
4. Go to **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `supabase_url` and `supabase_anon_key` in `_config.yml`.
5. As soon as it's live, open /elysium/ and sign up as **i de beZ**. That alias is the sovereign account (level 999, sovereign skills, can delete any guild post). Whoever registers it first owns it, so do it straight away.

Levels, stats and the sovereign skills are enforced by the database, so nobody can give themselves a higher level from their browser. Guild posts can also be deleted from Supabase → Table Editor → posts.

### Updating Elysium to v3 (the draft on the `elysium-v2` branch)

1. In Supabase **SQL Editor**, run `supabase/migration-002.sql`, then `supabase/migration-003.sql` (in that order; each is safe to run twice).
2. Merge the `elysium-v2` branch into `main`.

### v4: the server runs the game

Every change to a character (creating it, hunting, training, lifting, spending SP, binding spells, titles) is made by the
Supabase Edge Function `elysium-act`, which runs the same rules files the site uses. Players can read rows but not write them.

1. **Edge Functions → Deploy a new function → Via editor**, name it `elysium-act`, paste `supabase/functions/elysium-act/index.ts`, deploy.
   The file imports the rules from this repo at one fixed commit (`ENGINE_COMMIT` in the import lines). After changing
   any of `assets/js/elysium-{data,content,sys,phys,act}.js`, push, put the new commit hash in those lines and redeploy.
2. Push the site, then run `supabase/migration-004.sql` in the SQL Editor.

### The 3D world

`assets/js/world/` holds the world: `geo.js` (the ground, places and bodies, pure maths that the server also uses), `models.js`
(people, beasts and buildings built from simple solids), and `main.js` (rendering, movement under gravity, real-time fights).
`assets/js/elysium-shell.js` is everything over it: HUD, status sheet, Adventurers' Guild, map, conversations, touch controls and
the novice's path. Fights are simulated in the browser, then the server re-checks the log of casts (timing, mana, expected damage)
before it gives any reward.

### Spells and the physics check

A spell is a recipe: what the soul does to matter and how much (mass, speed, temperature change, power and time...).
`assets/js/elysium-phys.js` turns it into joules with real formulas, refuses anything that breaks a law (light speed,
absolute zero, energy from nothing, teleporting, time), and prices it against what the player's soul converts per cast,
which grows with level and mastery. Power and mana cost come from that, never from the description.

### Reading descriptions with a free model, and Azarius (optional)

Without this, the rules reader turns descriptions into recipes and Azarius stays silent. To use a model:

1. Make a free API key at console.groq.com (no card needed).
2. In Supabase, **Edge Functions → Secrets**, add `LLM_API_KEY` with that key. Optional: `LLM_BASE_URL` and `LLM_MODEL`
   for any other OpenAI-compatible provider (defaults: Groq, `openai/gpt-oss-120b`).
3. Set `elysium_ai: true` in `_config.yml` (only Azarius's own talk needs this; spells, explanations and the townspeople use the key as soon as it is there).

After changing any `assets/js/elysium-*.js` or `assets/js/world/*.js`, run `tools/build.sh` and commit `assets/js/elysium.min.js` and `assets/js/world.min.js`: those two are what the page loads.

### Lean proofs

`lean/Elysium/Spell.lean` states the laws every spell obeys (energy within the soul's cast, slower than light, above absolute zero,
within reach) in exact whole-number units, with theorems about them. The workflow `.github/workflows/lean.yml` runs every two hours:
it proves every newly bound spell with Lean (`by decide`, checked by Lean's kernel) and publishes the results to
`assets/data/proofs.json`, which the spell forge shows as "proved in Lean".

The model only writes down the recipe a description asks for; the physics check decides everything, and the player can edit
the numbers anyway. Each player gets 30 model calls an hour.
